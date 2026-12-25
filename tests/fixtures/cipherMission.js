export const TEST_FIXTURE_MISSION_ID = "test-fixture-mission";

export const testCipherMission = {
    id: TEST_FIXTURE_MISSION_ID,
    missionId: TEST_FIXTURE_MISSION_ID,
    factionId: "test-fixture-faction",
    title: "Test fixture mission",
    status: "available",
    templateId: "test-fixture-template",
    fields: [
        { name: "citizenSignal", label: "Test fixture signal" },
        { name: "supportingDetail", label: "Test fixture detail" },
    ],
    narrativeTemplate: "TEST_FIXTURE_NARRATIVE {{citizenSignal}} / {{supportingDetail}}",
    cipherContentStatus: "approved",
    cipherVariants: [
        {
            id: "test-cipher-alpha",
            missionId: TEST_FIXTURE_MISSION_ID,
            encodedMessage: "TEST_FIXTURE_ENCODED_ALPHA",
            expectedTranslation: "TEST_FIXTURE_TRANSLATION_ALPHA",
            investigationPathway: ["TEST_FIXTURE_PATHWAY_ALPHA"],
            evidenceRequirements: ["TEST_FIXTURE_EVIDENCE_ALPHA"],
        },
        {
            id: "test-cipher-beta",
            missionId: TEST_FIXTURE_MISSION_ID,
            encodedMessage: "TEST_FIXTURE_ENCODED_BETA",
            expectedTranslation: "TEST_FIXTURE_TRANSLATION_BETA",
            investigationPathway: ["TEST_FIXTURE_PATHWAY_BETA"],
            evidenceRequirements: ["TEST_FIXTURE_EVIDENCE_BETA"],
        },
        {
            id: "test-cipher-gamma",
            missionId: TEST_FIXTURE_MISSION_ID,
            encodedMessage: "TEST_FIXTURE_ENCODED_GAMMA",
            expectedTranslation: "TEST_FIXTURE_TRANSLATION_GAMMA",
            investigationPathway: ["TEST_FIXTURE_PATHWAY_GAMMA"],
            evidenceRequirements: ["TEST_FIXTURE_EVIDENCE_GAMMA"],
        },
    ],
};

export const testCipherRegistry = {
    factions: [{
        id: "test-fixture-faction",
        name: "Test fixture faction",
        status: "test-only",
        templates: [testCipherMission],
    }],
};
