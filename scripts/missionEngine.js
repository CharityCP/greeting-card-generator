export const MISSION_STATE_KEY = "synth-nova-mission-state-v1";

const STATE_VERSION = 1;
const RECENT_CIPHER_LIMIT = 24;
const CIPHER_VARIANT_COUNT = 3;

export class MissionInputError extends Error {
    constructor(invalidFields) {
        super(`Complete the required fields: ${invalidFields.join(", ")}.`);
        this.name = "MissionInputError";
        this.invalidFields = invalidFields;
    }
}

export class MissionConfigurationError extends Error {
    constructor(message) {
        super(message);
        this.name = "MissionConfigurationError";
    }
}

export function createInitialMissionState() {
    return {
        version: STATE_VERSION,
        rotationHistory: {},
        currentTransmission: null,
        citizenIntelligenceJournal: { entries: [] },
        collectedEvidence: [],
        investigationCheckpoints: [],
        missionProgression: {
            activeMissionId: null,
            completedMissionIds: [],
            pendingMissions: [],
        },
    };
}

export function createLocalStorageRepository(storage) {
    if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
        throw new TypeError("A localStorage-compatible persistence adapter is required.");
    }

    return {
        async readState() {
            const serialized = storage.getItem(MISSION_STATE_KEY);
            if (serialized === null) {
                return createInitialMissionState();
            }

            let state;
            try {
                state = JSON.parse(serialized);
            } catch (error) {
                throw new Error(`Saved mission state could not be read: ${error.message}`);
            }

            return validatePersistedState(state);
        },
        async writeState(state) {
            storage.setItem(MISSION_STATE_KEY, JSON.stringify(state));
        },
    };
}

export function createMissionEngine(registry, repository, now = () => new Date().toISOString()) {
    if (typeof repository?.readState !== "function" || typeof repository?.writeState !== "function") {
        throw new TypeError("The mission repository must provide readState and writeState methods.");
    }
    validateMissionRegistry(registry);

    let operationQueue = Promise.resolve();

    function serialize(operation) {
        const result = operationQueue.then(operation);
        operationQueue = result.then(() => undefined, () => undefined);
        return result;
    }

    async function generate(missionId, rawAnswers) {
        const mission = findMission(registry, missionId);
        validateMissionTemplate(mission);
        const answers = validateAnswers(mission, rawAnswers);
        const narrative = renderMissionNarrative(mission, answers);
        return serialize(async () => {
            const state = validatePersistedState(await repository.readState());
            let cipherVariant = null;
            let rotationHistory = state.rotationHistory;

            if (mission.cipherVariants.length > 0) {
                const currentRotation = state.rotationHistory[mission.id] ?? createInitialRotation();
                const selection = selectNextCipher(mission, currentRotation, answers);
                cipherVariant = selection.variant;
                rotationHistory = {
                    ...state.rotationHistory,
                    [mission.id]: selection.rotation,
                };
            }

            const currentTransmission = {
                missionId: mission.id,
                templateId: mission.templateId,
                answers,
                narrative,
                cipherVariantId: cipherVariant?.id ?? null,
                generatedAt: now(),
                cipherValidated: false,
            };
            const discoveryEventId = cipherVariant
                ? `cipher-discovery:${mission.id}:${cipherVariant.id}:${currentTransmission.generatedAt}:${state.citizenIntelligenceJournal.entries.length}`
                : null;
            const journalEntries = cipherVariant
                ? appendUniqueById(state.citizenIntelligenceJournal.entries, {
                    id: discoveryEventId,
                    type: "cipher-discovered",
                    missionId: mission.id,
                    cipherVariantId: cipherVariant.id,
                    discoveredAt: currentTransmission.generatedAt,
                })
                : state.citizenIntelligenceJournal.entries;

            await repository.writeState({
                ...state,
                rotationHistory,
                currentTransmission,
                citizenIntelligenceJournal: {
                    ...state.citizenIntelligenceJournal,
                    entries: journalEntries,
                },
                missionProgression: {
                    ...state.missionProgression,
                    activeMissionId: mission.id,
                },
            });

            return { ...currentTransmission, cipherVariant };
        });
    }

    function restore() {
        return serialize(async () => {
            const state = validatePersistedState(await repository.readState());
            const transmission = state.currentTransmission;
            if (!transmission) {
                return { state, transmission: null, cipherVariant: null };
            }

            const mission = findMission(registry, transmission.missionId);
            validateMissionTemplate(mission);
            const cipherVariant = mission.cipherVariants.find(
                (variant) => variant.id === transmission.cipherVariantId,
            ) ?? null;

            return { state, transmission, cipherVariant };
        });
    }

    function resetCurrentTransmission() {
        return serialize(async () => {
            const state = validatePersistedState(await repository.readState());
            const nextState = { ...state, currentTransmission: null };
            await repository.writeState(nextState);
            return nextState;
        });
    }

    function validateTranslation(missionId, cipherVariantId, translation) {
        const mission = findMission(registry, missionId);
        validateMissionTemplate(mission);
        const variant = mission.cipherVariants.find((item) => item.id === cipherVariantId);
        if (!variant) {
            throw new MissionConfigurationError("The selected cipher is not available for this mission.");
        }
        return typeof translation === "string"
            && translation.trim().toLowerCase() === variant.expectedTranslation.trim().toLowerCase();
    }

    async function validateAndRecordTranslation(missionId, cipherVariantId, translation) {
        if (!validateTranslation(missionId, cipherVariantId, translation)) {
            return { valid: false, transmission: null };
        }

        return serialize(async () => {
            const state = validatePersistedState(await repository.readState());
            const transmission = state.currentTransmission;
            if (
                transmission?.missionId !== missionId
                || transmission.cipherVariantId !== cipherVariantId
            ) {
                return { valid: false, transmission };
            }
            if (transmission.cipherValidated === true) {
                return { valid: true, transmission, state };
            }

            const mission = findMission(registry, missionId);
            const variant = mission.cipherVariants.find((item) => item.id === cipherVariantId);
            const validatedAt = now();
            const updatedTransmission = {
                ...transmission,
                cipherValidated: true,
                cipherValidatedAt: validatedAt,
            };
            const journalEntries = appendUniqueById(state.citizenIntelligenceJournal.entries, {
                id: `cipher-validation:${missionId}:${cipherVariantId}`,
                type: "cipher-translation-validated",
                missionId,
                cipherVariantId,
                translation: variant.expectedTranslation,
                validatedAt,
            });
            const investigationCheckpoints = variant.investigationCheckpoint
                ? upsertById(state.investigationCheckpoints, {
                    ...variant.investigationCheckpoint,
                    status: state.collectedEvidence.some((entry) => entry?.id === variant.investigationCheckpoint.id) ? "verified" : variant.investigationCheckpoint.status,
                    missionId,
                    cipherVariantId,
                    evidenceRequirements: variant.evidenceRequirements,
                })
                : state.investigationCheckpoints;
            const pendingMissions = variant.followUpMission
                ? upsertById(state.missionProgression.pendingMissions ?? [], variant.followUpMission)
                : state.missionProgression.pendingMissions ?? [];
            const nextState = {
                ...state,
                currentTransmission: updatedTransmission,
                citizenIntelligenceJournal: {
                    ...state.citizenIntelligenceJournal,
                    entries: journalEntries,
                },
                investigationCheckpoints,
                missionProgression: {
                    ...state.missionProgression,
                    pendingMissions,
                },
            };

            await repository.writeState(nextState);
            return { valid: true, transmission: updatedTransmission, state: nextState };
        });
    }

    function recordInvestigationEvidence(missionId, cipherVariantId, reference) {
        const mission = findMission(registry, missionId);
        const variant = mission.cipherVariants.find((item) => item.id === cipherVariantId);
        const checkpoint = variant?.investigationCheckpoint;
        if (!checkpoint || checkpoint.status !== "available" || !checkpoint.evidenceReference) {
            return Promise.resolve({ valid: false, reason: "unavailable" });
        }
        return serialize(async () => {
            const state = validatePersistedState(await repository.readState());
            const translated = state.citizenIntelligenceJournal.entries.some((entry) =>
                entry?.type === "cipher-translation-validated" && entry.missionId === missionId && entry.cipherVariantId === cipherVariantId
            );
            if (!translated) return { valid: false, reason: "locked", state };
            if (typeof reference !== "string" || reference.trim().toUpperCase() !== checkpoint.evidenceReference.toUpperCase()) {
                return { valid: false, reason: "incorrect", state };
            }
            if (state.collectedEvidence.some((entry) => entry?.id === checkpoint.id)) {
                return { valid: true, state };
            }
            const verifiedAt = now();
            const evidence = { id: checkpoint.id, missionId, cipherVariantId, reference: checkpoint.evidenceReference, verifiedAt };
            const nextState = {
                ...state,
                collectedEvidence: appendUniqueById(state.collectedEvidence, evidence),
                investigationCheckpoints: upsertById(state.investigationCheckpoints, { ...checkpoint, missionId, cipherVariantId, status: "verified", verifiedAt }),
                citizenIntelligenceJournal: {
                    ...state.citizenIntelligenceJournal,
                    entries: appendUniqueById(state.citizenIntelligenceJournal.entries, { id: `evidence:${checkpoint.id}`, type: "archive-evidence-verified", missionId, cipherVariantId, verifiedAt }),
                },
            };
            await repository.writeState(nextState);
            return { valid: true, state: nextState };
        });
    }

    return {
        recordInvestigationEvidence,
        generate,
        restore,
        resetCurrentTransmission,
        validateTranslation,
        validateAndRecordTranslation,
    };
}

export function renderMissionNarrative(mission, answers) {
    return renderMissionNarrativeParts(mission, answers)
        .map((part) => part.text)
        .join("");
}

export function renderMissionNarrativeParts(mission, answers) {
    validateMissionTemplate(mission);
    const parts = [];
    const placeholderPattern = /\{\{([A-Za-z][A-Za-z0-9_]*)\}\}/g;
    let previousIndex = 0;

    for (const match of mission.narrativeTemplate.matchAll(placeholderPattern)) {
        if (match.index > previousIndex) {
            parts.push({
                text: mission.narrativeTemplate.slice(previousIndex, match.index),
                isCitizenInput: false,
            });
        }

        const name = match[1];
        if (!Object.prototype.hasOwnProperty.call(answers, name)) {
            throw new MissionConfigurationError(`The mission narrative references an unknown field: ${name}.`);
        }
        if (typeof answers[name] !== "string") {
            throw new MissionConfigurationError(`The mission narrative field ${name} must be a string.`);
        }

        parts.push({ text: answers[name], isCitizenInput: true });
        previousIndex = match.index + match[0].length;
    }

    if (previousIndex < mission.narrativeTemplate.length) {
        parts.push({
            text: mission.narrativeTemplate.slice(previousIndex),
            isCitizenInput: false,
        });
    }
    return parts;
}

export function validateMissionTemplate(mission) {
    if (!mission || typeof mission.id !== "string" || mission.missionId !== mission.id) {
        throw new MissionConfigurationError("Every mission needs a matching id and missionId.");
    }
    if (typeof mission.templateId !== "string" || typeof mission.narrativeTemplate !== "string") {
        throw new MissionConfigurationError(`Mission ${mission.id} is missing its template definition.`);
    }
    if (!Array.isArray(mission.fields) || mission.fields.length === 0) {
        throw new MissionConfigurationError(`Mission ${mission.id} must define input fields.`);
    }

    const fieldNames = new Set();
    for (const field of mission.fields) {
        if (
            !field
            || typeof field.name !== "string"
            || typeof field.label !== "string"
            || fieldNames.has(field.name)
        ) {
            throw new MissionConfigurationError(`Mission ${mission.id} has an invalid or duplicate input field.`);
        }
        fieldNames.add(field.name);
    }

    const placeholders = new Set(
        Array.from(mission.narrativeTemplate.matchAll(/\{\{([A-Za-z][A-Za-z0-9_]*)\}\}/g), (match) => match[1]),
    );
    for (const name of placeholders) {
        if (!fieldNames.has(name)) {
            throw new MissionConfigurationError(`Mission ${mission.id} uses undefined field ${name}.`);
        }
    }
    for (const name of fieldNames) {
        if (!placeholders.has(name)) {
            throw new MissionConfigurationError(`Mission ${mission.id} does not use field ${name} in its narrative.`);
        }
    }

    validateCipherVariants(mission);
    return mission;
}

function validateCipherVariants(mission) {
    if (!Array.isArray(mission.cipherVariants)) {
        throw new MissionConfigurationError(`Mission ${mission.id} must define a cipherVariants array.`);
    }
    if (mission.cipherVariants.length === 0) {
        if (
            mission.cipherContentStatus !== "awaiting-authorship"
            || mission.introductoryCipherVariantId !== undefined
        ) {
            throw new MissionConfigurationError(`Mission ${mission.id} has no approved cipher content.`);
        }
        return;
    }
    if (
        mission.cipherContentStatus !== "approved"
        || mission.cipherVariants.length > CIPHER_VARIANT_COUNT
    ) {
        throw new MissionConfigurationError(`Mission ${mission.id} must have one to three approved cipher variants.`);
    }

    const ids = new Set();
    for (const variant of mission.cipherVariants) {
        if (
            !variant
            || typeof variant.id !== "string"
            || ids.has(variant.id)
            || variant.missionId !== mission.id
            || !isValidEncodedMessage(variant.encodedMessage)
            || typeof variant.expectedTranslation !== "string"
            || !variant.expectedTranslation.trim()
            || !Array.isArray(variant.investigationPathway)
            || variant.investigationPathway.length === 0
            || !variant.investigationPathway.every(isNonEmptyString)
            || !Array.isArray(variant.evidenceRequirements)
            || !variant.evidenceRequirements.every(isNonEmptyString)
            || (
                variant.investigationDirective !== undefined
                && !isNonEmptyString(variant.investigationDirective)
            )
            || (
                variant.missionNarrative !== undefined
                && !isNonEmptyString(variant.missionNarrative)
            )
            || (
                variant.discoveryLayer !== undefined
                && (!Number.isInteger(variant.discoveryLayer) || variant.discoveryLayer < 1)
            )
            || (
                variant.journalCheckpoints !== undefined
                && (
                    !Array.isArray(variant.journalCheckpoints)
                    || variant.journalCheckpoints.length === 0
                    || !variant.journalCheckpoints.every((checkpoint) =>
                        isRecord(checkpoint)
                        && isNonEmptyString(checkpoint.id)
                        && isNonEmptyString(checkpoint.label)
                        && ["discovered", "translated", "evidence", "reward", "locked"].includes(checkpoint.completion)
                    )
                )
            )
            || (
                variant.discoveryTitle !== undefined
                && !isNonEmptyString(variant.discoveryTitle)
            )
            || (
                variant.discoveryReward !== undefined
                && !isNonEmptyString(variant.discoveryReward)
            )
            || (
                variant.investigationCheckpoint !== undefined
                && (
                    !isRecord(variant.investigationCheckpoint)
                    || !isNonEmptyString(variant.investigationCheckpoint.id)
                    || !isNonEmptyString(variant.investigationCheckpoint.destination)
                    || !["pending-integration", "available"].includes(variant.investigationCheckpoint.status)
                    || (
                        variant.investigationCheckpoint.destinationFragment !== undefined
                        && !isNonEmptyString(variant.investigationCheckpoint.destinationFragment)
                    )
                )
            )
            || (
                variant.followUpMission !== undefined
                && (
                    !isRecord(variant.followUpMission)
                    || !isNonEmptyString(variant.followUpMission.id)
                    || variant.followUpMission.type !== "simulator"
                    || variant.followUpMission.status !== "pending-integration"
                )
            )
        ) {
            throw new MissionConfigurationError(`Mission ${mission.id} has an invalid cipher variant.`);
        }
        ids.add(variant.id);
    }

    if (
        mission.introductoryCipherVariantId !== undefined
        && (!isNonEmptyString(mission.introductoryCipherVariantId) || !ids.has(mission.introductoryCipherVariantId))
    ) {
        throw new MissionConfigurationError(`Mission ${mission.id} has an invalid introductory cipher variant.`);
    }
}

function isValidEncodedMessage(message) {
    if (isNonEmptyString(message)) {
        return true;
    }
    return Array.isArray(message)
        && message.length > 0
        && message.every((glyph) => {
            if (!isRecord(glyph) || !isNonEmptyString(glyph.alt)) {
                return false;
            }
            if (glyph.kind === "image") {
                if (!isNonEmptyString(glyph.src)) {
                    return false;
                }
                try {
                    return new URL(glyph.src, "https://synth-nova.invalid/").protocol === "https:";
                } catch {
                    return false;
                }
            }
            return glyph.kind === "text" && isNonEmptyString(glyph.glyph);
        });
}

function validateMissionRegistry(registry) {
    if (!registry || !Array.isArray(registry.factions)) {
        throw new MissionConfigurationError("The mission registry must define a factions array.");
    }

    const factionIds = new Set();
    const missionIds = new Set();
    const cipherIds = new Set();

    for (const faction of registry.factions) {
        if (
            !faction
            || typeof faction.id !== "string"
            || factionIds.has(faction.id)
            || !Array.isArray(faction.templates)
        ) {
            throw new MissionConfigurationError("The mission registry has an invalid or duplicate faction.");
        }
        factionIds.add(faction.id);

        for (const mission of faction.templates) {
            validateMissionTemplate(mission);
            if (mission.factionId !== faction.id || missionIds.has(mission.id)) {
                throw new MissionConfigurationError(`Mission ${mission.id} has an invalid faction or duplicate id.`);
            }
            missionIds.add(mission.id);

            for (const variant of mission.cipherVariants) {
                if (cipherIds.has(variant.id)) {
                    throw new MissionConfigurationError(`Cipher variant ${variant.id} has a duplicate id.`);
                }
                cipherIds.add(variant.id);
            }
        }
    }
}

function validateAnswers(mission, rawAnswers) {
    const invalidFields = [];
    const answers = {};

    for (const field of mission.fields) {
        const value = rawAnswers?.[field.name];
        if (typeof value !== "string" || !value.trim()) {
            invalidFields.push(field.label);
        } else {
            answers[field.name] = value.trim();
        }
    }

    if (invalidFields.length > 0) {
        throw new MissionInputError(invalidFields);
    }
    return answers;
}

function findMission(registry, missionId) {
    for (const faction of registry?.factions ?? []) {
        const mission = faction.templates?.find((template) => template.id === missionId);
        if (mission) {
            return mission;
        }
    }
    throw new MissionConfigurationError(`Mission ${missionId} is not registered.`);
}

function selectNextCipher(mission, currentRotation, answers) {
    const variantIds = new Set(mission.cipherVariants.map((variant) => variant.id));
    validateRotation(currentRotation, variantIds, mission.id);

    if (
        mission.introductoryCipherVariantId
        && currentRotation.cycle === 0
        && currentRotation.usedVariantIds.length === 0
        && currentRotation.history.length === 0
    ) {
        const variant = mission.cipherVariants.find(
            (candidate) => candidate.id === mission.introductoryCipherVariantId,
        );
        return {
            variant,
            rotation: {
                cycle: currentRotation.cycle,
                usedVariantIds: [variant.id],
                history: [variant.id],
            },
        };
    }

    if (mission.cipherVariants.length === 1) {
        const variant = mission.cipherVariants[0];
        return {
            variant,
            rotation: {
                cycle: currentRotation.usedVariantIds.includes(variant.id)
                    ? currentRotation.cycle + 1
                    : currentRotation.cycle,
                usedVariantIds: [variant.id],
                history: [...currentRotation.history, variant.id].slice(-RECENT_CIPHER_LIMIT),
            },
        };
    }

    let cycle = currentRotation.cycle;
    let usedVariantIds = [...currentRotation.usedVariantIds];
    if (usedVariantIds.length === mission.cipherVariants.length) {
        cycle += 1;
        usedVariantIds = [];
    }

    const lastSelectedId = currentRotation.history[currentRotation.history.length - 1] ?? null;
    const unusedVariants = mission.cipherVariants.filter(
        (variant) => !usedVariantIds.includes(variant.id) && variant.id !== lastSelectedId,
    );
    if (unusedVariants.length === 0) {
        throw new MissionConfigurationError(`Mission ${mission.id} cannot select a non-repeating cipher.`);
    }

    const citizenInput = mission.fields.map((field) => answers[field.name]).join("\u001f");
    const index = hash(`${mission.id}\u001f${cycle}\u001f${citizenInput}`) % unusedVariants.length;
    const variant = unusedVariants[index];

    return {
        variant,
        rotation: {
            cycle,
            usedVariantIds: [...usedVariantIds, variant.id],
            history: [...currentRotation.history, variant.id].slice(-RECENT_CIPHER_LIMIT),
        },
    };
}

function validateRotation(rotation, variantIds, missionId) {
    if (
        !rotation
        || !Number.isInteger(rotation.cycle)
        || rotation.cycle < 0
        || !Array.isArray(rotation.usedVariantIds)
        || !Array.isArray(rotation.history)
        || rotation.usedVariantIds.length > variantIds.size
        || new Set(rotation.usedVariantIds).size !== rotation.usedVariantIds.length
        || !rotation.usedVariantIds.every((id) => variantIds.has(id))
        || !rotation.history.every((id) => typeof id === "string")
    ) {
        throw new MissionConfigurationError(`Saved cipher rotation for ${missionId} is invalid.`);
    }
}

function validatePersistedState(state) {
    if (
        !state
        || state.version !== STATE_VERSION
        || !isRecord(state.rotationHistory)
        || !("currentTransmission" in state)
        || !isRecord(state.citizenIntelligenceJournal)
        || !Array.isArray(state.citizenIntelligenceJournal.entries)
        || !Array.isArray(state.collectedEvidence)
        || !Array.isArray(state.investigationCheckpoints)
        || !isRecord(state.missionProgression)
        || !Array.isArray(state.missionProgression.completedMissionIds)
        || (
            state.missionProgression.pendingMissions !== undefined
            && !Array.isArray(state.missionProgression.pendingMissions)
        )
    ) {
        throw new Error("Saved mission state has an unsupported or invalid structure.");
    }

    const transmission = state.currentTransmission;
    if (
        transmission !== null
        && (
            !isRecord(transmission)
            || typeof transmission.missionId !== "string"
            || typeof transmission.templateId !== "string"
            || !isRecord(transmission.answers)
            || !Object.values(transmission.answers).every((value) => typeof value === "string")
            || typeof transmission.narrative !== "string"
            || !(transmission.cipherVariantId === null || typeof transmission.cipherVariantId === "string")
            || typeof transmission.generatedAt !== "string"
            || (
                transmission.cipherValidated !== undefined
                && typeof transmission.cipherValidated !== "boolean"
            )
        )
    ) {
        throw new Error("Saved transmission has an unsupported or invalid structure.");
    }

    return state;
}

function createInitialRotation() {
    return { cycle: 0, usedVariantIds: [], history: [] };
}

function hash(value) {
    let result = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
        result = Math.imul(result ^ value.charCodeAt(index), 16777619);
    }
    return result >>> 0;
}

function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value) {
    return typeof value === "string" && value.trim().length > 0;
}

function appendUniqueById(entries, entry) {
    if (entries.some((existing) => existing?.id === entry.id)) {
        return entries;
    }
    return [...entries, entry];
}

function upsertById(entries, entry) {
    const index = entries.findIndex((existing) => existing?.id === entry.id);
    if (index === -1) {
        return [...entries, entry];
    }
    return entries.map((existing, entryIndex) => entryIndex === index ? entry : existing);
}
