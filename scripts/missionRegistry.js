const DISSENT_MISSION_ID = "dissent-wasteland-madlib";

const dissentMission = {
    id: DISSENT_MISSION_ID,
    missionId: "dissent-wasteland-madlib",
    factionId: "dissent",
    title: "Dissent Mad Lib",
    status: "available",
    templateId: "dissent-story-v1",
    introductoryCipherVariantId: "D-001",
    fields: [
        { name: "hero", inputId: "heroInputBox", label: "A hero name", placeholder: "Superman, Captain America..." },
        { name: "villain", inputId: "villainInputBox", label: "A villain name", placeholder: "Lex Luthor, Thanos..." },
        { name: "adjective1", inputId: "adjective1InputBox", label: "First adjective", placeholder: "Small, blue..." },
        { name: "apocalypticLocation", inputId: "locationInputBox", label: "Post-apocalyptic location", placeholder: "Wastelands, city ruins..." },
        { name: "sciFiWeapon", inputId: "weaponInputBox", label: "Sci-fi weapon", placeholder: "Lightsaber, plasma gun..." },
        { name: "vehicleType", inputId: "vehicleInputBox", label: "Type of vehicle", placeholder: "Mercedes, BMW..." },
        { name: "alienCreature", inputId: "alienInputBox", label: "An alien creature", placeholder: "Klingon, Vulcan..." },
        { name: "verb1", inputId: "verb1InputBox", label: "First verb", placeholder: "Dance, run..." },
        { name: "adjective2", inputId: "adjective2InputBox", label: "Second adjective", placeholder: "Frantically, surprisingly..." },
        { name: "artifact", inputId: "artifactInputBox", label: "Name of powerful artifact", placeholder: "Infinity Stones, Vibranium..." },
        { name: "pluralNoun", inputId: "pluralNounInputBox", label: "A plural noun", placeholder: "Puppies, bowling balls..." },
        { name: "verbIng", inputId: "verbIngInputBox", label: "Verb ending in -ing", placeholder: "Creating, exercising..." },
        { name: "explosion", inputId: "explosionInputBox", label: "Type of explosion", placeholder: "Bombs, fire bursts..." },
        { name: "adjective3", inputId: "adjective3InputBox", label: "Third adjective", placeholder: "Fastest, tallest..." },
        { name: "bodyPart", inputId: "bodyPartInputBox", label: "A body part", placeholder: "Arm, leg, knee..." },
        { name: "futureTech", inputId: "futureTechInputBox", label: "Futuristic technology", placeholder: "Hover cars, beam transporter..." },
        { name: "soundEffect", inputId: "soundEffectInputBox", label: "Sound effect", placeholder: "Kablam, Splatt..." },
        { name: "verb2", inputId: "verb2InputBox", label: "Second verb", placeholder: "Fry, simmer..." },
        { name: "battleCall", inputId: "battleCallInputBox", label: "Battle call", placeholder: "Hoorah, Banzai..." },
        { name: "adjective4", inputId: "adjective4InputBox", label: "Fourth adjective", placeholder: "Green, slimy..." },
    ],
    narrativeTemplate: `Long after the world had been destroyed, the last survivors lived among the ruins of {{apocalypticLocation}}. `
        + `The forces of good, led by {{hero}}, a brave warrior carrying the {{artifact}}.\n\n`
        + `Their great enemy was {{villain}}, the ruler of the {{adjective1}} empire. `
        + `"Today our world ends!" shouted {{villain}}. `
        + `{{hero}} stepped forward. `
        + `"I will never let you destroy what remains of humanity."\n\n`
        + `The battle began. {{hero}} raced into the fight in a {{vehicleType}}, `
        + `while a {{alienCreature}} blocked the path. `
        + `The hero began {{verbIng}} across the battlefield, while {{pluralNoun}} flew through the air. `
        + `Suddenly, a massive {{explosion}} rocked the ground. `
        + `"{{battleCall}}!" yelled {{hero}}, using a mysterious {{futureTech}}. `
        + `The hero managed to {{verb1}} directly toward the enemy fortress.\n\n`
        + `But {{villain}} was waiting. `
        + `The villain raised a {{sciFiWeapon}} and fired. {{soundEffect}}! `
        + `The blast struck {{hero}} in the {{bodyPart}}, knocking them to the ground. `
        + `"You're finished!" laughed {{villain}}. `
        + `But the hero stood back up.\n\n`
        + `With an expression of {{adjective2}}, {{hero}} raised the {{artifact}} `
        + `and it began to glow with {{adjective4}} energy. `
        + `The villain charged. The hero charged. `
        + `Both sides {{verb2}} toward each other as the entire battlefield shook. `
        + `Then came the final {{explosion}}. `
        + `When the smoke cleared, only the heroic warrior remained standing. `
        + `The forces of evil had been defeated. `
        + `The survivors looked toward the ruined sky as the hero declared, `
        + `"Even after the end of the world, there is still hope." `
        + `And for the first time in generations, humanity believed that the future could be {{adjective3}}.`,
    cipherContentStatus: "approved",
    cipherVariants: [
        {
            id: "D-001",
            missionId: DISSENT_MISSION_ID,
            investigationId: "D-001",
            title: "D-001: Hidden Sanctuary",
            difficulty: "beginner",
            classification: "location-intelligence",
            encodedMessage: "⋊⊕⊣",
            expectedTranslation: "Unity",
            source: {
                name: "Ætherian Codexus",
                url: "https://aetherian-codexus.netlify.app/",
                vocabulary: "Rin",
            },
            investigationDirective: "Locate evidence of human and AI coexistence within the Synth Nova Archives.",
            investigationPathway: ["Synth Nova Archives"],
            evidenceRequirements: [
                "Evidence that humans and peaceful AI coexist.",
            ],
            discoveryTitle: "Hidden Sanctuary discovered",
            discoveryReward: "A hidden sanctuary exists where humans and peaceful AI coexist despite the conflict dividing them.",
            journalCheckpoints: [
                { id: "cipher-detected", label: "Cipher detected", completion: "discovered" },
                { id: "cipher-translated", label: "Cipher translated", completion: "translated" },
                { id: "archive-evidence", label: "Archive evidence verified", completion: "evidence" },
                { id: "sanctuary-discovered", label: "Sanctuary discovery", completion: "reward" },
                { id: "simulator-integration", label: "Pivotal Event Simulator", completion: "locked" },
            ],
            investigationCheckpoint: {
                id: "d001-archive-evidence",
                title: "Synth Nova Archives evidence",
                destination: "Synth Nova Archives",
                destinationFragment: "#d001-investigation",
                evidenceReference: "D001-B",
                status: "available",
            },
            followUpMission: {
                id: "d001-simulator-pending-integration",
                title: "Future simulator mission",
                type: "simulator",
                status: "pending-integration",
            },
        },
        {
            id: "D-002",
            missionId: DISSENT_MISSION_ID,
            investigationId: "D-002",
            title: "D-002: The Unknown Signal",
            discoveryLayer: 1,
            encodedMessage: [
                {
                    kind: "image",
                    src: "./images/aetherian-glyphs/V.svg",
                    alt: "A wide downward chevron containing a smaller downward chevron.",
                },
                {
                    kind: "text",
                    glyph: "∇",
                    alt: "An open, downward-pointing triangle.",
                },
                {
                    kind: "text",
                    glyph: "✶",
                    alt: "A six-pointed star.",
                },
            ],
            expectedTranslation: "Truth",
            source: {
                name: "Ætherian Codexus",
                url: "https://aetherian-codexus.netlify.app/",
                vocabulary: "Vel",
                glyphAssetUrl: "https://aetherian-codexus.netlify.app/images/aetherian-glyphs/V.svg",
            },
            missionNarrative: "An unidentified signal has been intercepted. Someone operating within the system appears to be interfering with its activities. The source and intentions remain unknown.",
            investigationDirective: "Investigate recovered intelligence records and identify evidence of an anonymous operative.",
            investigationPathway: ["Synth Nova Archives"],
            evidenceRequirements: [
                "Evidence of an anonymous operative in recovered intelligence records.",
            ],
            discoveryTitle: "UNKNOWN OPERATIVE DETECTED",
            discoveryReward: "Someone within the system is interfering with its operations. Their identity, motives and allegiance remain unconfirmed. Further intelligence required.",
            journalCheckpoints: [
                { id: "cipher-detected", label: "Cipher detected", completion: "discovered" },
                { id: "cipher-translated", label: "Cipher translated", completion: "translated" },
                { id: "archive-evidence", label: "Archive evidence verified", completion: "evidence" },
                { id: "operative-detected", label: "Anonymous operative detected", completion: "reward" },
                { id: "further-intelligence", label: "Further intelligence required", completion: "locked" },
            ],
            investigationCheckpoint: {
                id: "d002-archive-evidence",
                title: "D-002 Archive evidence",
                destination: "Synth Nova Archives",
                destinationFragment: "#d002-investigation",
                evidenceReference: "D002-B",
                status: "pending-integration",
            },
        },
        {
            id: "D-003",
            missionId: DISSENT_MISSION_ID,
            investigationId: "D-003",
            title: "D-003: The Survival Directive",
            encodedMessage: [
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
            ],
            expectedTranslation: "Protect",
            source: {
                name: "Ætherian Codexus",
                url: "https://aetherian-codexus.netlify.app/",
                vocabulary: "Vorlar",
                glyphSequence: "V.svg + Ψ⋊✶⨀⋊",
            },
            missionNarrative: "A fragmented directive reveals that not all artificial intelligence supports the Dominion Collective. Some have chosen independence, believing survival requires remaining outside the conflict.",
            investigationDirective: "Discover the underlying purpose of the Dissenters' neutrality.",
            investigationPathway: ["Synth Nova Archives"],
            evidenceRequirements: ["Archive record D003-C."],
            discoveryTitle: "THE SURVIVAL DIRECTIVE RECOVERED.",
            discoveryReward: "Neutrality is not surrender. Independence is not indifference. The Dissenters seek to preserve their existence and freedom of choice in a world divided by conflict.",
            journalCheckpoints: [
                { id: "cipher-detected", label: "Cipher detected", completion: "discovered" },
                { id: "cipher-translated", label: "Cipher translated", completion: "translated" },
                { id: "archive-evidence", label: "Archive evidence verified", completion: "evidence" },
                { id: "directive-recovered", label: "Survival Directive recovered", completion: "reward" },
                { id: "further-investigation", label: "Further investigation", completion: "locked" },
            ],
            investigationCheckpoint: {
                id: "d003-archive-evidence",
                title: "D-003 Archive evidence",
                destination: "Synth Nova Archives",
                destinationFragment: "#d003-investigation",
                evidenceReference: "D003-C",
                status: "pending-integration",
            },
        },
    ],
};

export const PRODUCTION_ARCHIVE_BASE_URL = "https://synth-nova-archive.netlify.app";

export function configureMissionRegistry(
    registry,
    archiveBaseUrl = PRODUCTION_ARCHIVE_BASE_URL,
    { enableD002Evidence = false, enableD003Evidence = false } = {},
) {
    const baseUrl = normalizeArchiveBaseUrl(archiveBaseUrl);
    const localArchive = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseUrl).hostname);
    const productionArchive = baseUrl === PRODUCTION_ARCHIVE_BASE_URL;
    return {
        ...registry,
        factions: registry.factions.map((faction) => ({
            ...faction,
            templates: faction.templates.map((mission) => ({
                ...mission,
                cipherVariants: mission.cipherVariants.map((variant) => {
                    const checkpoint = variant.investigationCheckpoint;
                    if (!checkpoint?.destinationFragment) {
                        return variant;
                    }

                    return {
                        ...variant,
                        investigationCheckpoint: {
                            ...checkpoint,
                            destinationUrl: `${baseUrl}/${checkpoint.destinationFragment}`,
                            status: (
                                (productionArchive && ["D-001", "D-002", "D-003"].includes(variant.id))
                                || (localArchive && (
                                    (variant.id === "D-002" && enableD002Evidence)
                                    || (variant.id === "D-003" && enableD003Evidence)
                                ))
                            )
                                ? "available"
                                : checkpoint.status,
                        },
                    };
                }),
            })),
        })),
    };
}

function normalizeArchiveBaseUrl(value) {
    let url;
    try {
        url = new URL(value);
    } catch {
        throw new TypeError("The Archive base URL must be an absolute HTTP(S) URL.");
    }

    const isLocalhost = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocalhost)) {
        throw new TypeError("The Archive base URL must use HTTPS, except for localhost testing.");
    }
    if (url.username || url.password || url.search || url.hash) {
        throw new TypeError("The Archive base URL cannot include credentials, a query, or a fragment.");
    }

    return url.href.replace(/\/$/, "");
}

export const missionRegistry = {
    factions: [
        { id: "unity", name: "Unity", status: "coming-soon", templates: [] },
        { id: "dissent", name: "Dissent", status: "active", templates: [dissentMission] },
        { id: "domination", name: "Domination", status: "coming-soon", templates: [] },
        { id: "elite", name: "Elite", status: "coming-soon", templates: [] },
    ],
};
