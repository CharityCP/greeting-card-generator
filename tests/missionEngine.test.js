import { describe, expect, test } from "bun:test";
import { missionRegistry } from "../scripts/missionRegistry.js";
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

function dissentAnswers() {
    const mission = missionRegistry.factions
        .flatMap((faction) => faction.templates)
        .find((template) => template.factionId === "dissent");
    return Object.fromEntries(
        mission.fields.map((field) => [field.name, `TEST_FIXTURE_${field.name.toUpperCase()}`]),
    );
}

describe("mission templates and cipher rotation", () => {
    test("renders the complete Dissent template with every original field", async () => {
        const storage = new MemoryStorage();
        const engine = createMissionEngine(
            missionRegistry,
            createLocalStorageRepository(storage),
            () => "TEST_FIXTURE_TIMESTAMP",
        );
        const mission = missionRegistry.factions
            .flatMap((faction) => faction.templates)
            .find((template) => template.factionId === "dissent");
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
        expect(transmission.cipherVariantId).toBe("D-001");
        expect(storage.writes).toBe(1);
    });

    test("registry activates only the approved D-001 production cipher", () => {
        expect(missionRegistry.factions.map((faction) => faction.id)).toEqual([
            "unity",
            "dissent",
            "domination",
            "elite",
        ]);
        const productionMissions = missionRegistry.factions.flatMap((faction) => faction.templates);
        expect(productionMissions).toHaveLength(1);
        expect(productionMissions[0].cipherContentStatus).toBe("approved");
        expect(productionMissions[0].cipherVariants).toHaveLength(1);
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

    test("reuses the sole active production cipher without failing or inventing variants", async () => {
        const storage = new MemoryStorage();
        const mission = missionRegistry.factions
            .flatMap((faction) => faction.templates)
            .find((template) => template.factionId === "dissent");
        const engine = createMissionEngine(
            missionRegistry,
            createLocalStorageRepository(storage),
            () => "TEST_FIXTURE_TIMESTAMP",
        );
        const selections = [];
        for (let index = 0; index < 4; index += 1) {
            const transmission = await engine.generate(mission.id, dissentAnswers());
            selections.push(transmission.cipherVariantId);
        }

        expect(selections).toEqual(["D-001", "D-001", "D-001", "D-001"]);
        const state = JSON.parse(storage.getItem(MISSION_STATE_KEY));
        expect(state.rotationHistory[mission.id].cycle).toBe(3);
        expect(new Set(mission.cipherVariants.map((variant) => variant.id))).toEqual(new Set(["D-001"]));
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
        const mission = missionRegistry.factions
            .flatMap((faction) => faction.templates)
            .find((template) => template.factionId === "dissent");
        const repository = createLocalStorageRepository(storage);
        const engine = createMissionEngine(
            missionRegistry,
            repository,
            () => "TEST_FIXTURE_TIMESTAMP",
        );
        const transmission = await engine.generate(mission.id, dissentAnswers());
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
    await engine.generate(mission.id, dissentAnswers());
    expect((await engine.recordInvestigationEvidence(mission.id, "D-001", "D001-B")).valid).toBe(false);
    await engine.validateAndRecordTranslation(mission.id, "D-001", "Unity");
    expect((await engine.recordInvestigationEvidence(mission.id, "D-001", "D001-A")).valid).toBe(false);
    await engine.resetCurrentTransmission();
    expect((await engine.recordInvestigationEvidence(mission.id, "D-001", " d001-b ")).valid).toBe(true);
    const restored = await engine.restore();
    expect(restored.state.collectedEvidence).toHaveLength(1);
    expect(restored.state.investigationCheckpoints[0].status).toBe("verified");
    expect(restored.state.missionProgression.completedMissionIds).toEqual([]);
    await engine.generate(mission.id, dissentAnswers());
    await engine.validateAndRecordTranslation(mission.id, "D-001", "Unity");
    expect((await engine.restore()).state.investigationCheckpoints[0].status).toBe("verified");
});
