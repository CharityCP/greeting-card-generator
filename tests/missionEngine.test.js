import { describe, expect, test } from "bun:test";
import {
    configureMissionRegistry,
    missionRegistry,
    PRODUCTION_ARCHIVE_BASE_URL,
} from "../scripts/missionRegistry.js";
import {
    MISSION_STATE_KEY,
    createInitialMissionState,
    createLocalStorageRepository,
    createMissionEngine,
    MissionConfigurationError,
    MissionInputError,
    renderMissionNarrativeParts,
    validateMissionTemplate,
} from "../scripts/missionEngine.js";
import {
    testCipherMission,
    testCipherRegistry,
    TEST_FIXTURE_MISSION_ID,
} from "./fixtures/cipherMission.js";

class MemoryStorage {
    values = new Map();
    reads = 0;
    writes = 0;

    getItem(key) {
        this.reads += 1;
        return this.values.get(key) ?? null;
    }

    setItem(key, value) {
        this.writes += 1;
        this.values.set(key, value);
    }
}

function createFixtureEngine(storage = new MemoryStorage()) {
    const repository = createLocalStorageRepository(storage);
    const engine = createMissionEngine(
        testCipherRegistry,
        repository,
        () => "TEST_FIXTURE_TIMESTAMP",
    );
    return { engine, repository, storage };
}

function fixtureAnswers(citizenSignal = "TEST_FIXTURE_INPUT", supportingDetail = "TEST_FIXTURE_DETAIL") {
    return { citizenSignal, supportingDetail };
}

function dissentAnswers(prefix = "TEST_FIXTURE") {
    const mission = missionRegistry.factions
        .flatMap((faction) => faction.templates)
        .find((template) => template.factionId === "dissent");
    return Object.fromEntries(
        mission.fields.map((field) => [field.name, `${prefix}_${field.name.toUpperCase()}`]),
    );
}

function dissentMission() {
    return missionRegistry.factions
        .flatMap((faction) => faction.templates)
        .find((template) => template.factionId === "dissent");
}

async function generateVariant(engine, mission, variantId, answers = dissentAnswers()) {
    let transmission = await engine.generate(mission.id, answers);
    for (
        let attempt = 1;
        transmission.cipherVariantId !== variantId && attempt < mission.cipherVariants.length * 2 + 1;
        attempt += 1
    ) {
        transmission = await engine.generate(mission.id, answers);
    }
    expect(transmission.cipherVariantId).toBe(variantId);
    return transmission;
}

describe("mission templates and cipher rotation", () => {
    test("renders the complete Dissent template with every original field", async () => {
        const storage = new MemoryStorage();
        const engine = createMissionEngine(
            missionRegistry,
            createLocalStorageRepository(storage),
            () => "TEST_FIXTURE_TIMESTAMP",
        );
        const mission = dissentMission();
        const answers = dissentAnswers();
        const transmission = await engine.generate(mission.id, answers);

        expect(mission.fields).toHaveLength(20);
        expect(transmission.narrative).toContain("Long after the world had been destroyed");
        expect(transmission.narrative).toContain("Even after the end of the world, there is still hope.");
        for (const value of Object.values(answers)) {
            expect(transmission.narrative).toContain(value);
        }
        const narrativeParts = renderMissionNarrativeParts(mission, answers);
        expect(narrativeParts.map((part) => part.text).join("")).toBe(transmission.narrative);
        expect(narrativeParts.filter((part) => part.isCitizenInput).map((part) => part.text)).toEqual(
            [...mission.narrativeTemplate.matchAll(/\{\{([A-Za-z][A-Za-z0-9_]*)\}\}/g)]
                .map((match) => answers[match[1]]),
        );
        expect(transmission.narrative.split("\n\n")).toHaveLength(5);
        expect(["D-001", "D-002", "D-003"]).toContain(transmission.cipherVariantId);
        expect(storage.writes).toBe(1);
    });

    test("registry activates only the approved D-001, D-002, and D-003 production ciphers", () => {
        expect(missionRegistry.factions.map((faction) => faction.id)).toEqual([
            "unity",
            "dissent",
            "domination",
            "elite",
        ]);
        const productionMissions = missionRegistry.factions.flatMap((faction) => faction.templates);
        expect(productionMissions).toHaveLength(1);
        expect(productionMissions[0].cipherContentStatus).toBe("approved");
        expect(productionMissions[0].cipherVariants).toHaveLength(3);
        expect(productionMissions[0].cipherVariants[0]).toMatchObject({
            id: "D-001",
            missionId: productionMissions[0].id,
            difficulty: "beginner",
            classification: "location-intelligence",
            encodedMessage: "⋊⊕⊣",
            expectedTranslation: "Unity",
        });
        expect(productionMissions[0].cipherVariants[0].investigationCheckpoint.status)
            .toBe("available");
        expect(productionMissions[0].cipherVariants[0].followUpMission.status)
            .toBe("pending-integration");
        const d002 = productionMissions[0].cipherVariants[1];
        expect(d002).toMatchObject({
            id: "D-002",
            missionId: productionMissions[0].id,
            investigationId: "D-002",
            title: "D-002: The Unknown Signal",
            discoveryLayer: 1,
            expectedTranslation: "Truth",
            source: {
                name: "Ætherian Codexus",
                vocabulary: "Vel",
                glyphAssetUrl: "https://aetherian-codexus.netlify.app/images/aetherian-glyphs/V.svg",
            },
            investigationCheckpoint: {
                id: "d002-archive-evidence",
                destinationFragment: "#d002-investigation",
                evidenceReference: "D002-B",
                status: "pending-integration",
            },
        });
        expect(d002.encodedMessage).toEqual([
            {
                kind: "image",
                src: "./images/aetherian-glyphs/V.svg",
                alt: "A wide downward chevron containing a smaller downward chevron.",
            },
            { kind: "text", glyph: "∇", alt: "An open, downward-pointing triangle." },
            { kind: "text", glyph: "✶", alt: "A six-pointed star." },
        ]);
        expect(d002.investigationCheckpoint.destinationUrl).toBeUndefined();
        expect(d002.missionNarrative).toBe(
            "An unidentified signal has been intercepted. Someone operating within the system appears to be interfering with its activities. The source and intentions remain unknown.",
        );
        expect(d002.discoveryReward).toBe(
            "Someone within the system is interfering with its operations. Their identity, motives and allegiance remain unconfirmed. Further intelligence required.",
        );
        const d003 = productionMissions[0].cipherVariants[2];
        expect(d003).toMatchObject({
            id: "D-003",
            missionId: productionMissions[0].id,
            investigationId: "D-003",
            title: "D-003: The Survival Directive",
            expectedTranslation: "Protect",
            source: {
                name: "Ætherian Codexus",
                vocabulary: "Vorlar",
                glyphSequence: "V.svg + Ψ⋊✶⨀⋊",
            },
            missionNarrative: "A fragmented directive reveals that not all artificial intelligence supports the Dominion Collective. Some have chosen independence, believing survival requires remaining outside the conflict.",
            investigationDirective: "Discover the underlying purpose of the Dissenters' neutrality.",
            discoveryTitle: "THE SURVIVAL DIRECTIVE RECOVERED.",
            discoveryReward: "Neutrality is not surrender. Independence is not indifference. The Dissenters seek to preserve their existence and freedom of choice in a world divided by conflict.",
            investigationCheckpoint: {
                id: "d003-archive-evidence",
                destinationFragment: "#d003-investigation",
                evidenceReference: "D003-C",
                status: "pending-integration",
            },
        });
        expect(d003.encodedMessage).toEqual([
            {
                kind: "image",
                src: "./images/aetherian-glyphs/V.svg",
                alt: "A wide downward chevron containing a smaller downward chevron.",
            },
            { kind: "text", glyph: "Ψ", alt: "A three-pronged, psi-shaped symbol." },
            { kind: "text", glyph: "⋊", alt: "A hooked, right-facing shape with a vertical stroke." },
            { kind: "text", glyph: "✶", alt: "A six-pointed star." },
            { kind: "text", glyph: "⨀", alt: "A circular outline with one centered dot." },
            { kind: "text", glyph: "⋊", alt: "A hooked, right-facing shape with a vertical stroke." },
        ]);
    });

    test("enables published production checkpoints and keeps local overrides configurable", () => {
        const productionRegistry = configureMissionRegistry(missionRegistry);
        const localRegistry = configureMissionRegistry(
            missionRegistry,
            "http://localhost:5174",
            { enableD002Evidence: true },
        );
        const allLocalCheckpointsRegistry = configureMissionRegistry(
            missionRegistry,
            "http://localhost:5174",
            { enableD002Evidence: true, enableD003Evidence: true },
        );
        const findVariants = (registry) => registry.factions
            .flatMap((faction) => faction.templates)
            .find((template) => template.factionId === "dissent")
            .cipherVariants;
        const productionVariants = findVariants(productionRegistry);
        const localVariants = findVariants(localRegistry);
        const allLocalVariants = findVariants(allLocalCheckpointsRegistry);

        expect(PRODUCTION_ARCHIVE_BASE_URL).toBe("https://synth-nova-archive.netlify.app");
        expect(productionVariants[0].investigationCheckpoint).toMatchObject({
            destinationUrl: "https://synth-nova-archive.netlify.app/#d001-investigation",
            status: "available",
        });
        expect(productionVariants[1].investigationCheckpoint).toMatchObject({
            destinationUrl: "https://synth-nova-archive.netlify.app/#d002-investigation",
            status: "available",
        });
        expect(productionVariants[2].investigationCheckpoint).toMatchObject({
            destinationUrl: "https://synth-nova-archive.netlify.app/#d003-investigation",
            status: "available",
        });
        expect(localVariants.map((variant) => variant.investigationCheckpoint.destinationUrl)).toEqual([
            "http://localhost:5174/#d001-investigation",
            "http://localhost:5174/#d002-investigation",
            "http://localhost:5174/#d003-investigation",
        ]);
        expect(localVariants[1].investigationCheckpoint.status).toBe("available");
        expect(localVariants[2].investigationCheckpoint).toMatchObject({
            destinationUrl: "http://localhost:5174/#d003-investigation",
            status: "pending-integration",
        });
        expect(allLocalVariants[2].investigationCheckpoint.status).toBe("available");
        expect(configureMissionRegistry(
            missionRegistry,
            "https://synth-nova-archive.netlify.app",
            { enableD002Evidence: true, enableD003Evidence: true },
        ).factions[1].templates[0].cipherVariants.map(
            (variant) => variant.investigationCheckpoint.status,
        )).toEqual(["available", "available", "available"]);
        expect(configureMissionRegistry(
            missionRegistry,
            "https://staging.example",
            { enableD002Evidence: true, enableD003Evidence: true },
        ).factions[1].templates[0].cipherVariants.map(
            (variant) => variant.investigationCheckpoint.status,
        )).toEqual(["available", "pending-integration", "pending-integration"]);
    });

    test("rejects executable asset URLs in structured cipher glyphs", () => {
        const mission = dissentMission();
        const invalidMission = {
            ...mission,
            cipherVariants: mission.cipherVariants.map((variant) => variant.id === "D-002"
                ? {
                    ...variant,
                    encodedMessage: variant.encodedMessage.map((glyph) => glyph.kind === "image"
                        ? { ...glyph, src: "javascript:alert(1)" }
                        : glyph),
                }
                : variant),
        };

        expect(() => validateMissionTemplate(invalidMission)).toThrow(MissionConfigurationError);
    });

    test("initial state reserves journal, evidence, checkpoint, and progression collections", () => {
        expect(createInitialMissionState()).toMatchObject({
            citizenIntelligenceJournal: { entries: [] },
            collectedEvidence: [],
            investigationCheckpoints: [],
            missionProgression: {
                activeMissionId: null,
                completedMissionIds: [],
            },
        });
    });

    test("accepts one active authored variant while preserving the three-variant ceiling", () => {
        expect(validateMissionTemplate(testCipherMission)).toBe(testCipherMission);
        expect(validateMissionTemplate({
            ...testCipherMission,
            cipherVariants: testCipherMission.cipherVariants.slice(0, 2),
        })).toBeDefined();
        expect(() => validateMissionTemplate({
            ...testCipherMission,
            cipherVariants: [...testCipherMission.cipherVariants, testCipherMission.cipherVariants[0]],
        })).toThrow(MissionConfigurationError);
        expect(() => validateMissionTemplate({
            ...testCipherMission,
            cipherVariants: testCipherMission.cipherVariants.map((variant) => ({
                ...variant,
                missionId: "another-test-mission",
            })),
        })).toThrow(MissionConfigurationError);
        expect(() => validateMissionTemplate({
            ...testCipherMission,
            cipherVariants: testCipherMission.cipherVariants.map((variant, index) => ({
                ...variant,
                id: index === 2 ? testCipherMission.cipherVariants[0].id : variant.id,
            })),
        })).toThrow(MissionConfigurationError);
    });

    test("rotates through all three approved production ciphers without cycle repeats", async () => {
        const storage = new MemoryStorage();
        const mission = dissentMission();
        const engine = createMissionEngine(
            missionRegistry,
            createLocalStorageRepository(storage),
            () => "TEST_FIXTURE_TIMESTAMP",
        );
        const selections = [];
        for (let index = 0; index < 9; index += 1) {
            const transmission = await engine.generate(mission.id, dissentAnswers());
            selections.push(transmission.cipherVariantId);
        }

        expect(selections[0]).toBe("D-001");
        expect(new Set(selections.slice(1, 3))).toEqual(new Set(["D-002", "D-003"]));
        for (let index = 0; index < selections.length; index += 3) {
            expect(new Set(selections.slice(index, index + 3))).toEqual(
                new Set(["D-001", "D-002", "D-003"]),
            );
        }
        for (let index = 1; index < selections.length; index += 1) {
            expect(selections[index]).not.toBe(selections[index - 1]);
        }
        const state = JSON.parse(storage.getItem(MISSION_STATE_KEY));
        expect(state.rotationHistory[mission.id].cycle).toBe(2);
        expect(new Set(mission.cipherVariants.map((variant) => variant.id))).toEqual(
            new Set(["D-001", "D-002", "D-003"]),
        );
    });

    test("fresh Dissent progress starts with D-001 and citizen input selects D-002 or D-003 next", async () => {
        const storage = new MemoryStorage();
        const repository = createLocalStorageRepository(storage);
        const mission = dissentMission();
        const engine = createMissionEngine(missionRegistry, repository);
        const first = await engine.generate(mission.id, dissentAnswers());

        expect(first.cipherVariantId).toBe("D-001");
        expect((await repository.readState()).rotationHistory[mission.id]).toEqual({
            cycle: 0,
            usedVariantIds: ["D-001"],
            history: ["D-001"],
        });

        const savedState = storage.getItem(MISSION_STATE_KEY);
        const nextVariants = new Set();
        for (let index = 0; index < 30; index += 1) {
            const citizenStorage = new MemoryStorage();
            citizenStorage.setItem(MISSION_STATE_KEY, savedState);
            const citizenEngine = createMissionEngine(
                missionRegistry,
                createLocalStorageRepository(citizenStorage),
            );
            const answers = dissentAnswers();
            answers.battleCall = `TEST_FIXTURE_CITIZEN_${index % 2 === 0 ? "A" : "B"}`;
            const next = await citizenEngine.generate(
                mission.id,
                answers,
            );
            nextVariants.add(next.cipherVariantId);
            expect(["D-002", "D-003"]).toContain(next.cipherVariantId);
        }
        expect(nextVariants).toEqual(new Set(["D-002", "D-003"]));
    });

    test("existing Dissent citizens continue saved rotation and retain evidence and journal progress", async () => {
        const storage = new MemoryStorage();
        const repository = createLocalStorageRepository(storage);
        const mission = dissentMission();
        const engine = createMissionEngine(missionRegistry, repository);
        const first = await engine.generate(mission.id, dissentAnswers());
        const second = await engine.generate(mission.id, dissentAnswers("TEST_FIXTURE_SECOND"));
        const saved = await repository.readState();
        const existingEvidence = [{ missionId: mission.id, reference: "D001-B" }];
        const existingJournalEntry = { id: "TEST_FIXTURE_SAVED_PROGRESS", type: "evidence-collected" };
        await repository.writeState({
            ...saved,
            collectedEvidence: existingEvidence,
            citizenIntelligenceJournal: {
                ...saved.citizenIntelligenceJournal,
                entries: [...saved.citizenIntelligenceJournal.entries, existingJournalEntry],
            },
        });

        const refreshedEngine = createMissionEngine(
            missionRegistry,
            createLocalStorageRepository(storage),
        );
        const restored = await refreshedEngine.restore();
        expect(restored.transmission.cipherVariantId).toBe(second.cipherVariantId);
        expect(restored.state.rotationHistory[mission.id].history).toEqual([
            first.cipherVariantId,
            second.cipherVariantId,
        ]);

        const third = await refreshedEngine.generate(mission.id, dissentAnswers("TEST_FIXTURE_THIRD"));
        expect(third.cipherVariantId).not.toBe("D-001");
        expect(third.cipherVariantId).not.toBe(second.cipherVariantId);
        const continuedState = await createLocalStorageRepository(storage).readState();
        expect(continuedState.collectedEvidence).toEqual(existingEvidence);
        expect(continuedState.citizenIntelligenceJournal.entries).toContainEqual(existingJournalEntry);
    });

    test("reset after the D-001 introduction does not restart the Dissent rotation", async () => {
        const repository = createLocalStorageRepository(new MemoryStorage());
        const engine = createMissionEngine(missionRegistry, repository);
        const mission = dissentMission();
        const first = await engine.generate(mission.id, dissentAnswers());
        await engine.resetCurrentTransmission();
        const resetState = await repository.readState();
        const next = await engine.generate(mission.id, dissentAnswers("TEST_FIXTURE_AFTER_RESET"));

        expect(first.cipherVariantId).toBe("D-001");
        expect(resetState.rotationHistory[mission.id].history).toEqual(["D-001"]);
        expect(next.cipherVariantId).not.toBe("D-001");
    });

    test("citizen input influences selection among eligible fixture variants", async () => {
        const seedStorage = new MemoryStorage();
        const { engine: seedEngine } = createFixtureEngine(seedStorage);
        await seedEngine.generate(TEST_FIXTURE_MISSION_ID, fixtureAnswers("TEST_FIXTURE_SEED"));
        const savedState = seedStorage.getItem(MISSION_STATE_KEY);
        const selectedIds = new Set();
        for (let index = 0; index < 30; index += 1) {
            const storage = new MemoryStorage();
            storage.setItem(MISSION_STATE_KEY, savedState);
            const { engine } = createFixtureEngine(storage);
            const transmission = await engine.generate(
                TEST_FIXTURE_MISSION_ID,
                fixtureAnswers(`TEST_FIXTURE_INPUT_${index}`),
            );
            selectedIds.add(transmission.cipherVariantId);
        }

        expect(selectedIds.size).toBeGreaterThan(1);
    });

    test("uses each fixture cipher once per cycle and never repeats at a cycle boundary", async () => {
        const { engine } = createFixtureEngine();
        const selections = [];
        for (let index = 0; index < 12; index += 1) {
            const transmission = await engine.generate(
                TEST_FIXTURE_MISSION_ID,
                fixtureAnswers(`TEST_FIXTURE_INPUT_${index}`),
            );
            selections.push(transmission.cipherVariantId);
        }

        for (let index = 0; index < selections.length; index += 3) {
            expect(new Set(selections.slice(index, index + 3)).size).toBe(3);
        }
        for (let index = 1; index < selections.length; index += 1) {
            expect(selections[index]).not.toBe(selections[index - 1]);
        }
    });

    test("serializes concurrent generations without skipping or repeating a cycle", async () => {
        const { engine } = createFixtureEngine();
        const transmissions = await Promise.all(
            Array.from({ length: 6 }, (_, index) => engine.generate(
                TEST_FIXTURE_MISSION_ID,
                fixtureAnswers(`TEST_FIXTURE_PARALLEL_${index}`),
            )),
        );
        const selectedIds = transmissions.map((transmission) => transmission.cipherVariantId);

        expect(new Set(selectedIds.slice(0, 3)).size).toBe(3);
        expect(new Set(selectedIds.slice(3, 6)).size).toBe(3);
        for (let index = 1; index < selectedIds.length; index += 1) {
            expect(selectedIds[index]).not.toBe(selectedIds[index - 1]);
        }
    });

    test("persists the current transmission and restores it without advancing rotation", async () => {
        const { engine, storage, repository } = createFixtureEngine();
        const transmission = await engine.generate(TEST_FIXTURE_MISSION_ID, fixtureAnswers());
        const storedBeforeRestore = await repository.readState();
        const writesBeforeRestore = storage.writes;
        const refreshedEngine = createMissionEngine(testCipherRegistry, repository);
        const restored = await refreshedEngine.restore();
        const storedAfterRestore = await repository.readState();

        expect(restored.transmission).toEqual(storedBeforeRestore.currentTransmission);
        expect(restored.cipherVariant.id).toBe(transmission.cipherVariantId);
        expect(storedAfterRestore.rotationHistory).toEqual(storedBeforeRestore.rotationHistory);
        expect(storage.writes).toBe(writesBeforeRestore);

        const next = await refreshedEngine.generate(
            TEST_FIXTURE_MISSION_ID,
            fixtureAnswers("TEST_FIXTURE_AFTER_REFRESH"),
        );
        expect(next.cipherVariantId).not.toBe(transmission.cipherVariantId);
    });

    test("rejects invalid input before reading or changing persisted rotation", async () => {
        const { engine, storage } = createFixtureEngine();

        await expect(engine.generate(TEST_FIXTURE_MISSION_ID, {
            citizenSignal: "   ",
            supportingDetail: "TEST_FIXTURE_DETAIL",
        })).rejects.toBeInstanceOf(MissionInputError);

        expect(storage.reads).toBe(0);
        expect(storage.writes).toBe(0);
    });

    test("reset clears only the current transmission and leaves rotation untouched", async () => {
        const { engine, repository } = createFixtureEngine();
        const first = await engine.generate(TEST_FIXTURE_MISSION_ID, fixtureAnswers());
        const beforeReset = await repository.readState();
        await repository.writeState({
            ...beforeReset,
            citizenIntelligenceJournal: { entries: [{ id: "TEST_FIXTURE_ENTRY" }] },
            collectedEvidence: ["TEST_FIXTURE_EVIDENCE"],
            investigationCheckpoints: ["TEST_FIXTURE_CHECKPOINT"],
            missionProgression: {
                activeMissionId: TEST_FIXTURE_MISSION_ID,
                completedMissionIds: ["TEST_FIXTURE_COMPLETED_MISSION"],
            },
        });

        const afterReset = await engine.resetCurrentTransmission();
        expect(afterReset.currentTransmission).toBeNull();
        expect(afterReset.rotationHistory).toEqual(beforeReset.rotationHistory);
        expect(afterReset.citizenIntelligenceJournal).toEqual({
            entries: [{ id: "TEST_FIXTURE_ENTRY" }],
        });
        expect(afterReset.collectedEvidence).toEqual(["TEST_FIXTURE_EVIDENCE"]);
        expect(afterReset.investigationCheckpoints).toEqual(["TEST_FIXTURE_CHECKPOINT"]);
        expect(afterReset.missionProgression).toEqual({
            activeMissionId: TEST_FIXTURE_MISSION_ID,
            completedMissionIds: ["TEST_FIXTURE_COMPLETED_MISSION"],
        });

        const next = await engine.generate(
            TEST_FIXTURE_MISSION_ID,
            fixtureAnswers("TEST_FIXTURE_NEXT_INPUT"),
        );
        expect(next.cipherVariantId).not.toBe(first.cipherVariantId);
    });

    test("performs a local-only translation comparison for authored test fixtures", () => {
        const { engine } = createFixtureEngine();
        const variant = testCipherMission.cipherVariants[0];

        expect(engine.validateTranslation(
            TEST_FIXTURE_MISSION_ID,
            variant.id,
            `  ${variant.expectedTranslation.toUpperCase()}  `,
        )).toBe(true);
        expect(engine.validateTranslation(
            TEST_FIXTURE_MISSION_ID,
            variant.id,
            "TEST_FIXTURE_WRONG_TRANSLATION",
        )).toBe(false);
    });

    test("persists D-001 discovery, validated translation, archive checkpoint, and pending simulator", async () => {
        const storage = new MemoryStorage();
        const mission = dissentMission();
        const repository = createLocalStorageRepository(storage);
        const engine = createMissionEngine(
            missionRegistry,
            repository,
            () => "TEST_FIXTURE_TIMESTAMP",
        );
        const transmission = await generateVariant(engine, mission, "D-001");
        const discovered = await repository.readState();
        const writesBeforeInvalid = storage.writes;
        const invalidResult = await engine.validateAndRecordTranslation(
            mission.id,
            "D-001",
            "TEST_FIXTURE_WRONG_TRANSLATION",
        );

        expect(transmission.cipherVariantId).toBe("D-001");
        expect(discovered.citizenIntelligenceJournal.entries).toContainEqual(expect.objectContaining({
            type: "cipher-discovered",
            cipherVariantId: "D-001",
        }));
        expect(invalidResult.valid).toBe(false);
        expect(storage.writes).toBe(writesBeforeInvalid);

        const result = await engine.validateAndRecordTranslation(mission.id, "D-001", "  uNiTy  ");
        expect(result.valid).toBe(true);
        expect(result.transmission.cipherValidated).toBe(true);
        expect(result.state.citizenIntelligenceJournal.entries).toContainEqual(expect.objectContaining({
            type: "cipher-translation-validated",
            cipherVariantId: "D-001",
            translation: "Unity",
        }));
        expect(result.state.investigationCheckpoints).toContainEqual(expect.objectContaining({
            id: "d001-archive-evidence",
            destination: "Synth Nova Archives",
            status: "available",
        }));
        expect(result.state.missionProgression.pendingMissions).toContainEqual(expect.objectContaining({
            id: "d001-simulator-pending-integration",
            status: "pending-integration",
        }));
        expect(result.state.collectedEvidence).toEqual([]);

        const writesAfterValidation = storage.writes;
        const repeatedResult = await engine.validateAndRecordTranslation(mission.id, "D-001", "Unity");
        expect(repeatedResult.valid).toBe(true);
        expect(storage.writes).toBe(writesAfterValidation);
        expect((await engine.restore()).transmission.cipherValidated).toBe(true);
    });
});

test("D-001 evidence requires translation and survives reset without unlocking the simulator", async () => {
    const storage = new MemoryStorage();
    const repository = createLocalStorageRepository(storage);
    const engine = createMissionEngine(missionRegistry, repository);
    const mission = missionRegistry.factions.flatMap(f => f.templates)[0];
    await generateVariant(engine, mission, "D-001");
    expect((await engine.recordInvestigationEvidence(mission.id, "D-001", "D001-B")).valid).toBe(false);
    await engine.validateAndRecordTranslation(mission.id, "D-001", "Unity");
    expect((await engine.recordInvestigationEvidence(mission.id, "D-001", "D001-A")).valid).toBe(false);
    await engine.resetCurrentTransmission();
    expect((await engine.recordInvestigationEvidence(mission.id, "D-001", " d001-b ")).valid).toBe(true);
    const restored = await engine.restore();
    expect(restored.state.collectedEvidence).toHaveLength(1);
    expect(restored.state.investigationCheckpoints[0].status).toBe("verified");
    expect(restored.state.missionProgression.completedMissionIds).toEqual([]);
    await generateVariant(engine, mission, "D-001");
    await engine.validateAndRecordTranslation(mission.id, "D-001", "Unity");
    expect((await engine.restore()).state.investigationCheckpoints[0].status).toBe("verified");
});

test("D-002 translation and Archive checkpoint remain independent and persist", async () => {
    const storage = new MemoryStorage();
    const repository = createLocalStorageRepository(storage);
    const localRegistry = configureMissionRegistry(
        missionRegistry,
        "http://localhost:5174",
        { enableD002Evidence: true },
    );
    const engine = createMissionEngine(localRegistry, repository);
    const mission = localRegistry.factions.flatMap((faction) => faction.templates)
        .find((template) => template.factionId === "dissent");

    await generateVariant(engine, mission, "D-001");
    const d001Translation = await engine.validateAndRecordTranslation(mission.id, "D-001", "Unity");
    expect(d001Translation.valid).toBe(true);

    await generateVariant(engine, mission, "D-002");
    const writesBeforeInvalid = storage.writes;
    const invalidTranslation = await engine.validateAndRecordTranslation(
        mission.id,
        "D-002",
        "TEST_FIXTURE_WRONG_TRANSLATION",
    );
    expect(invalidTranslation.valid).toBe(false);
    expect(storage.writes).toBe(writesBeforeInvalid);
    expect(await engine.recordInvestigationEvidence(
        mission.id,
        "D-002",
        "D002-B",
    )).toMatchObject({ valid: false, reason: "locked" });

    const d002Translation = await engine.validateAndRecordTranslation(
        mission.id,
        "D-002",
        "  tRuTh  ",
    );
    expect(d002Translation.valid).toBe(true);
    expect(d002Translation.state.citizenIntelligenceJournal.entries).toContainEqual(expect.objectContaining({
        type: "cipher-translation-validated",
        cipherVariantId: "D-002",
        translation: "Truth",
    }));
    expect(d002Translation.state.investigationCheckpoints).toContainEqual(expect.objectContaining({
        id: "d001-archive-evidence",
        status: "available",
    }));
    expect(d002Translation.state.investigationCheckpoints).toContainEqual(expect.objectContaining({
        id: "d002-archive-evidence",
        destinationUrl: "http://localhost:5174/#d002-investigation",
        status: "available",
        destinationFragment: "#d002-investigation",
    }));

    expect((await engine.recordInvestigationEvidence(
        mission.id,
        "D-001",
        "D002-B",
    )).valid).toBe(false);
    expect((await engine.recordInvestigationEvidence(
        mission.id,
        "D-002",
        "D001-B",
    )).valid).toBe(false);
    expect((await engine.recordInvestigationEvidence(
        mission.id,
        "D-002",
        "D002-A",
    )).valid).toBe(false);

    const verifiedD002 = await engine.recordInvestigationEvidence(
        mission.id,
        "D-002",
        " d002-b ",
    );
    expect(verifiedD002.valid).toBe(true);
    expect(verifiedD002.state.collectedEvidence).toContainEqual(expect.objectContaining({
        id: "d002-archive-evidence",
        reference: "D002-B",
        cipherVariantId: "D-002",
    }));

    await engine.resetCurrentTransmission();
    const restored = await createMissionEngine(
        localRegistry,
        createLocalStorageRepository(storage),
    ).restore();
    expect(restored.transmission).toBeNull();
    expect(restored.state.citizenIntelligenceJournal.entries).toContainEqual(expect.objectContaining({
        type: "cipher-translation-validated",
        cipherVariantId: "D-001",
    }));
    expect(restored.state.citizenIntelligenceJournal.entries).toContainEqual(expect.objectContaining({
        type: "cipher-translation-validated",
        cipherVariantId: "D-002",
    }));
    expect(restored.state.investigationCheckpoints).toContainEqual(expect.objectContaining({
        id: "d002-archive-evidence",
        status: "verified",
    }));
    expect(restored.state.collectedEvidence).toContainEqual(expect.objectContaining({
        id: "d002-archive-evidence",
        reference: "D002-B",
    }));
});

test("D-003 evidence validates only after translation and persists independently", async () => {
    const storage = new MemoryStorage();
    const localRegistry = configureMissionRegistry(
        missionRegistry,
        "http://localhost:5174",
        { enableD002Evidence: true, enableD003Evidence: true },
    );
    const repository = createLocalStorageRepository(storage);
    const engine = createMissionEngine(localRegistry, repository);
    const mission = localRegistry.factions.flatMap((faction) => faction.templates)
        .find((template) => template.factionId === "dissent");

    await generateVariant(engine, mission, "D-001");
    expect((await engine.validateAndRecordTranslation(mission.id, "D-001", "Unity")).valid).toBe(true);
    expect((await engine.recordInvestigationEvidence(mission.id, "D-001", "D001-B")).valid).toBe(true);
    await generateVariant(engine, mission, "D-002");
    expect((await engine.validateAndRecordTranslation(mission.id, "D-002", "Truth")).valid).toBe(true);
    expect((await engine.recordInvestigationEvidence(mission.id, "D-002", "D002-B")).valid).toBe(true);
    await generateVariant(engine, mission, "D-003");
    expect(await engine.recordInvestigationEvidence(
        mission.id,
        "D-003",
        "D003-C",
    )).toMatchObject({ valid: false, reason: "locked" });
    const d003Translation = await engine.validateAndRecordTranslation(
        mission.id,
        "D-003",
        "  pRoTeCt  ",
    );

    expect(d003Translation.valid).toBe(true);
    expect(d003Translation.state.citizenIntelligenceJournal.entries).toContainEqual(expect.objectContaining({
        type: "cipher-translation-validated",
        cipherVariantId: "D-003",
        translation: "Protect",
    }));
    expect(d003Translation.state.investigationCheckpoints).toContainEqual(expect.objectContaining({
        id: "d003-archive-evidence",
        destinationUrl: "http://localhost:5174/#d003-investigation",
        evidenceReference: "D003-C",
        status: "available",
    }));
    for (const reference of ["D003-A", "D003-B", "D001-B", "D002-B"]) {
        expect(await engine.recordInvestigationEvidence(
            mission.id,
            "D-003",
            reference,
        )).toMatchObject({ valid: false, reason: "incorrect" });
    }

    const verifiedD003 = await engine.recordInvestigationEvidence(
        mission.id,
        "D-003",
        "D003-C",
    );
    expect(verifiedD003.valid).toBe(true);
    expect(verifiedD003.state.collectedEvidence).toContainEqual(expect.objectContaining({
        id: "d003-archive-evidence",
        reference: "D003-C",
        cipherVariantId: "D-003",
    }));

    const refreshed = await createMissionEngine(
        localRegistry,
        createLocalStorageRepository(storage),
    ).restore();
    expect(refreshed.transmission).toMatchObject({
        cipherVariantId: "D-003",
        cipherValidated: true,
    });

    await engine.resetCurrentTransmission();
    const restored = await createMissionEngine(
        localRegistry,
        createLocalStorageRepository(storage),
    ).restore();
    expect(restored.transmission).toBeNull();
    for (const cipherVariantId of ["D-001", "D-002", "D-003"]) {
        expect(restored.state.citizenIntelligenceJournal.entries).toContainEqual(expect.objectContaining({
            type: "cipher-translation-validated",
            cipherVariantId,
        }));
    }
    expect(restored.state.collectedEvidence.map((evidence) => evidence.id)).toEqual([
        "d001-archive-evidence",
        "d002-archive-evidence",
        "d003-archive-evidence",
    ]);
    expect(restored.state.investigationCheckpoints).toContainEqual(expect.objectContaining({
        id: "d003-archive-evidence",
        status: "verified",
    }));
});
