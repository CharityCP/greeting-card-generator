import {
    createMissionEngine,
    createLocalStorageRepository,
    MissionInputError,
    renderMissionNarrativeParts,
} from "./missionEngine.js";
import {
    configureMissionRegistry,
    missionRegistry,
    PRODUCTION_ARCHIVE_BASE_URL,
} from "./missionRegistry.js";

const localArchiveBaseUrl = import.meta.env.DEV ? __LOCAL_ARCHIVE_BASE_URL__ : "";
const configuredRegistry = configureMissionRegistry(
    missionRegistry,
    localArchiveBaseUrl || PRODUCTION_ARCHIVE_BASE_URL,
    {
        enableD002Evidence: Boolean(localArchiveBaseUrl),
        enableD003Evidence: Boolean(localArchiveBaseUrl),
    },
);
const mission = configuredRegistry.factions
    .flatMap((faction) => faction.templates)
    .find((template) => template.factionId === "dissent");
const form = document.querySelector("#madlib-form");
const missionFields = document.querySelector("#mission-fields");
const formTitle = document.querySelector("#form-title");
const storyOutput = document.querySelector("#story-output");
const transmissionStatus = document.querySelector("#transmission-status");
const cipherStatus = document.querySelector("#cipher-status");
const cipherAvailability = document.querySelector("#cipher-availability");
const cipherDetails = document.querySelector("#cipher-details");
const cipherVariantTitle = document.querySelector("#cipher-variant-title");
const cipherClassification = document.querySelector("#cipher-classification");
const cipherVariantNarrative = document.querySelector("#cipher-variant-narrative");
const cipherMessage = document.querySelector("#cipher-message");
const investigationDirective = document.querySelector("#investigation-directive");
const investigationDirectiveText = document.querySelector("#investigation-directive-text");
const pathwayList = document.querySelector("#investigation-pathway");
const evidenceList = document.querySelector("#evidence-requirements");
const checkpointStatus = document.querySelector("#checkpoint-status");
const futureMissionStatus = document.querySelector("#future-mission-status");
const cipherTranslation = document.querySelector("#cipher-translation");
const codexusLink = document.querySelector("#open-codexus");
const cipherValidationButton = document.querySelector("#validate-cipher");
const nextDestinationButton = document.querySelector("#next-destination");
const cipherValidationStatus = document.querySelector("#cipher-validation-status");
const d001 = mission.cipherVariants.find((v) => v.id === "D-001");
const archivePanel = document.querySelector("#archive-evidence-panel");
const archiveEvidenceControls = document.querySelector("#archive-evidence-controls");
const archiveEvidenceInstructions = document.querySelector("#archive-evidence-instructions");
const archivePendingStatus = document.querySelector("#archive-pending-status");
const archiveLink = document.querySelector("#archive-destination-link");
const archiveReference = document.querySelector("#archive-reference");
const verifyEvidence = document.querySelector("#verify-archive-evidence");
const evidenceStatus = document.querySelector("#archive-evidence-status");
const journal = document.querySelector("#investigation-journal");
const journalInvestigationTitle = document.querySelector("#journal-investigation-title");
const discovery = document.querySelector("#investigation-discovery");
const discoveryTitle = document.querySelector("#discovery-title");
const discoveryReward = document.querySelector("#discovery-reward");
const discoveryArtwork = document.querySelector("#discovery-artwork");
const discoveryFollowUp = document.querySelector("#discovery-follow-up");
const initialStory = "Complete all transmission parameters, then generate your story.";

if (
    !mission
    || !(form instanceof HTMLFormElement)
    || !(missionFields instanceof HTMLDivElement)
    || !(formTitle instanceof HTMLHeadingElement)
    || !(storyOutput instanceof HTMLDivElement)
    || !(transmissionStatus instanceof HTMLParagraphElement)
    || !(cipherStatus instanceof HTMLParagraphElement)
    || !(cipherAvailability instanceof HTMLParagraphElement)
    || !(cipherDetails instanceof HTMLDivElement)
    || !(cipherVariantTitle instanceof HTMLHeadingElement)
    || !(cipherClassification instanceof HTMLParagraphElement)
    || !(cipherVariantNarrative instanceof HTMLParagraphElement)
    || !(cipherMessage instanceof HTMLParagraphElement)
    || !(investigationDirective instanceof HTMLElement)
    || !(investigationDirectiveText instanceof HTMLParagraphElement)
    || !(pathwayList instanceof HTMLOListElement)
    || !(evidenceList instanceof HTMLUListElement)
    || !(checkpointStatus instanceof HTMLParagraphElement)
    || !(futureMissionStatus instanceof HTMLParagraphElement)
    || !(cipherTranslation instanceof HTMLTextAreaElement)
    || !(codexusLink instanceof HTMLAnchorElement)
    || !(cipherValidationButton instanceof HTMLButtonElement)
    || !(nextDestinationButton instanceof HTMLButtonElement)
    || !(cipherValidationStatus instanceof HTMLParagraphElement)
    || !(journal instanceof HTMLOListElement)
    || !(journalInvestigationTitle instanceof HTMLParagraphElement)
    || !(archivePendingStatus instanceof HTMLParagraphElement)
    || !(discoveryTitle instanceof HTMLHeadingElement)
    || !(discoveryReward instanceof HTMLParagraphElement)
    || !(discoveryArtwork instanceof HTMLElement)
    || !(discoveryFollowUp instanceof HTMLParagraphElement)
) {
    throw new Error("Mission terminal elements are missing.");
}

for (const field of mission.fields) {
    const label = document.createElement("label");
    label.className = "field";
    label.htmlFor = field.inputId;

    const labelText = document.createElement("span");
    labelText.textContent = field.label;

    const input = document.createElement("input");
    input.id = field.inputId;
    input.name = field.name;
    input.type = "text";
    input.required = true;
    input.placeholder = field.placeholder;

    label.append(labelText, input);
    missionFields.append(label);
}

formTitle.textContent = mission.title;

let engine;
let activeCipher = null;

try {
    engine = createMissionEngine(
        configuredRegistry,
        createLocalStorageRepository(window.localStorage),
    );
} catch (error) {
    reportError("Mission storage could not be initialized", error, transmissionStatus);
}

function renderCipherUnavailable(message, status = "Awaiting transmission") {
    activeCipher = null;
    cipherDetails.hidden = true;
    cipherAvailability.hidden = false;
    cipherAvailability.textContent = message;
    cipherStatus.textContent = status;
    cipherVariantTitle.textContent = "";
    cipherClassification.textContent = "";
    cipherVariantNarrative.textContent = "";
    cipherVariantNarrative.hidden = true;
    cipherMessage.textContent = "";
    cipherMessage.classList.remove("has-glyphs");
    investigationDirective.hidden = true;
    investigationDirectiveText.textContent = "";
    pathwayList.replaceChildren();
    evidenceList.replaceChildren();
    checkpointStatus.textContent = "";
    futureMissionStatus.textContent = "";
    cipherTranslation.value = "";
    cipherTranslation.disabled = true;
    cipherTranslation.placeholder = "Generate a Dissent transmission to receive a cipher.";
    cipherValidationButton.disabled = true;
    nextDestinationButton.disabled = true;
    cipherValidationStatus.textContent = "";
}

renderCipherUnavailable("Generate a Dissent transmission to reveal an approved cipher.");
renderNarrativePlaceholder();

function renderNarrativePlaceholder() {
    const placeholder = document.createElement("p");
    placeholder.className = "narrative-placeholder";
    placeholder.textContent = initialStory;
    storyOutput.replaceChildren(placeholder);
}

function renderNarrative(answers) {
    storyOutput.replaceChildren();
    let paragraph = document.createElement("p");
    storyOutput.append(paragraph);

    for (const part of renderMissionNarrativeParts(mission, answers)) {
        const chunks = part.isCitizenInput ? [part.text] : part.text.split(/(\n\n)/);
        for (const chunk of chunks) {
            if (chunk === "\n\n") {
                paragraph = document.createElement("p");
                storyOutput.append(paragraph);
            } else if (chunk) {
                if (part.isCitizenInput) {
                    const citizenWord = document.createElement("span");
                    citizenWord.className = "citizen-word";
                    citizenWord.textContent = chunk;
                    paragraph.append(citizenWord);
                } else {
                    paragraph.append(document.createTextNode(chunk));
                }
            }
        }
    }
}

function renderCipher(variant, isValidated = false) {
    if (!variant) {
        renderCipherUnavailable("No cipher is associated with this saved transmission.");
        return;
    }

    activeCipher = variant;
    cipherStatus.textContent = isValidated ? "Translation validated" : "Cipher revealed";
    cipherAvailability.hidden = true;
    cipherDetails.hidden = false;
    cipherVariantTitle.textContent = variant.title;
    cipherClassification.textContent = [
        variant.difficulty,
        variant.classification,
        variant.discoveryLayer ? `Discovery layer ${variant.discoveryLayer}` : "",
    ].filter(Boolean).join(" / ");
    cipherVariantNarrative.textContent = variant.missionNarrative ?? "";
    cipherVariantNarrative.hidden = !variant.missionNarrative;
    renderEncodedMessage(variant.encodedMessage);
    investigationDirective.hidden = !isValidated;
    if (isValidated) {
        renderInvestigationDirective(variant);
    }
    cipherTranslation.placeholder = `Enter the translation for ${variant.title}.`;
    cipherTranslation.disabled = false;
    cipherValidationButton.disabled = false;
    nextDestinationButton.disabled = !isValidated || !variant.investigationCheckpoint?.destinationUrl;
    cipherValidationStatus.textContent = isValidated
        ? `Translation validated: ${variant.expectedTranslation}.`
        : "";
}

function renderEncodedMessage(message) {
    cipherMessage.replaceChildren();
    if (typeof message === "string") {
        cipherMessage.classList.remove("has-glyphs");
        cipherMessage.textContent = message;
        cipherMessage.setAttribute(
            "aria-label",
            "Encoded Ætherian glyph sequence. Translate it using the Codexus.",
        );
        return;
    }

    cipherMessage.classList.add("has-glyphs");
    cipherMessage.setAttribute(
        "aria-label",
        `Encoded Ætherian glyph sequence: ${message.map((glyph) => glyph.alt).join(" ")} Translate it using the Codexus.`,
    );
    for (const glyph of message) {
        if (glyph.kind === "image") {
            const image = document.createElement("img");
            image.className = "cipher-glyph-image";
            image.src = glyph.src;
            image.alt = "";
            image.setAttribute("aria-hidden", "true");
            cipherMessage.append(image);
        } else {
            const symbol = document.createElement("span");
            symbol.className = "cipher-glyph-symbol";
            symbol.textContent = glyph.glyph;
            symbol.setAttribute("aria-hidden", "true");
            cipherMessage.append(symbol);
        }
    }
}

function renderInvestigationDirective(variant) {
    investigationDirectiveText.textContent = variant.investigationDirective;
    renderList(pathwayList, variant.investigationPathway);
    renderList(evidenceList, variant.evidenceRequirements);
    const checkpoint = variant.investigationCheckpoint;
    checkpointStatus.textContent = checkpoint.status === "pending-integration"
        ? `Archive evidence checkpoint pending integration. Planned destination: ${checkpoint.destinationFragment}. Evidence reference ${checkpoint.evidenceReference} awaits the Archive exhibit.`
        : `Archive evidence checkpoint: ${checkpoint.title} — find the matching record in the Archive.`;
    futureMissionStatus.hidden = !variant.followUpMission;
    futureMissionStatus.textContent = variant.followUpMission
        ? `${variant.followUpMission.title}: pending integration.`
        : "";
}

function renderList(list, entries) {
    list.replaceChildren();
    for (const entry of entries) {
        const item = document.createElement("li");
        item.textContent = entry;
        list.append(item);
    }
}

function renderTransmission(transmission, cipherVariant) {
    renderNarrative(transmission.answers);
    storyOutput.classList.add("has-transmission");
    transmissionStatus.textContent = "Transmission restored";
    cipherTranslation.value = "";
    archiveReference.value = "";
    renderCipher(cipherVariant, transmission.cipherValidated === true);

    for (const field of mission.fields) {
        const input = form.elements.namedItem(field.name);
        if (input instanceof HTMLInputElement) {
            input.value = transmission.answers[field.name] ?? "";
        }
    }
}

function reportError(prefix, error, statusElement) {
    const detail = error instanceof Error ? error.message : String(error);
    statusElement.textContent = `${prefix}: ${detail}`;
    console.error(prefix, error);
}

function renderJournal(state) {
    const entries = state?.citizenIntelligenceJournal?.entries ?? [];
    const history = state?.rotationHistory?.[mission.id]?.history ?? [];
    const selectedVariantId = activeCipher?.id
        ?? state?.currentTransmission?.cipherVariantId
        ?? history[history.length - 1]
        ?? d001.id;
    const variant = mission.cipherVariants.find((item) => item.id === selectedVariantId) ?? d001;
    const checkpoint = variant.investigationCheckpoint;
    const discovered = entries.some((entry) =>
        entry?.cipherVariantId === variant.id && entry.type === "cipher-discovered"
    );
    const translated = entries.some((entry) =>
        entry?.cipherVariantId === variant.id && entry.type === "cipher-translation-validated"
    );
    const verified = translated && (state?.collectedEvidence ?? []).some((entry) => entry?.id === checkpoint?.id);
    const checkpoints = variant.journalCheckpoints.map((item) => {
        let stepState = "locked";
        if (item.completion === "discovered") {
            stepState = discovered ? "complete" : "pending";
        } else if (item.completion === "translated") {
            stepState = translated ? "complete" : discovered ? "pending" : "locked";
        } else if (item.completion === "evidence") {
            stepState = verified ? "complete" : translated ? "pending" : "locked";
        } else if (item.completion === "reward") {
            stepState = verified ? "complete" : "locked";
        }
        return { label: item.label, state: stepState };
    });

    journalInvestigationTitle.textContent = variant.title;
    journal.setAttribute("aria-label", `${variant.title} checkpoints`);
    journal.replaceChildren();
    for (const [index, checkpoint] of checkpoints.entries()) {
        const item = document.createElement("li");
        item.className = "progress-step";
        item.dataset.state = checkpoint.state;
        item.setAttribute("aria-label", `${checkpoint.state}: ${checkpoint.label}`);

        const marker = document.createElement("span");
        marker.className = "checkpoint-marker";
        marker.setAttribute("aria-hidden", "true");
        marker.textContent = String(index + 1).padStart(2, "0");

        const label = document.createElement("span");
        label.className = "checkpoint-label";
        label.textContent = checkpoint.label;

        const status = document.createElement("span");
        status.className = "checkpoint-state";
        status.textContent = checkpoint.state;

        item.append(marker, label, status);
        journal.append(item);
    }

    archivePanel.hidden = !translated;
    archiveEvidenceInstructions.hidden = !translated || verified || checkpoint?.status === "pending-integration";
    archivePendingStatus.hidden = !translated || checkpoint?.status !== "pending-integration";
    archivePendingStatus.textContent = archivePendingStatus.hidden
        ? ""
        : `Planned Archive destination ${checkpoint.destinationFragment} is pending integration. Evidence reference ${checkpoint.evidenceReference} cannot be verified until its exhibit is available.`;
    archiveEvidenceControls.hidden = !translated
        || verified
        || checkpoint?.status !== "available"
        || !checkpoint.evidenceReference;
    archiveEvidenceInstructions.textContent = variant.id === "D-001"
        ? "Visit the Synth Nova Archives and identify the record that supports human and peaceful AI coexistence."
        : variant.id === "D-002"
            ? "Review the recovered intelligence records for evidence of an anonymous operative."
            : "Submit the Archive record reference associated with this investigation.";
    if (checkpoint?.destinationUrl && checkpoint.status === "available" && translated) {
        archiveLink.href = checkpoint.destinationUrl;
        archiveLink.hidden = false;
        archiveLink.textContent = `Open ${checkpoint.destination}`;
    } else {
        archiveLink.removeAttribute("href");
        archiveLink.hidden = true;
    }
    discovery.hidden = !verified;
    discoveryTitle.textContent = verified ? variant.discoveryTitle ?? "Investigation confirmed" : "";
    discoveryReward.textContent = verified ? variant.discoveryReward ?? "" : "";
    discoveryArtwork.hidden = !verified || !variant.discoveryArtwork;
    discoveryFollowUp.hidden = !verified || !variant.followUpMission;
    discoveryFollowUp.textContent = variant.followUpMission
        ? `Investigation complete. ${variant.followUpMission.title} integration is pending.`
        : "";
    archiveReference.disabled = verified;
    verifyEvidence.disabled = archiveEvidenceControls.hidden;
    nextDestinationButton.disabled = !translated
        || checkpoint?.status !== "available"
        || !checkpoint.destinationUrl;
    if (verified) {
        evidenceStatus.textContent = "Evidence verified. Your discovery is saved.";
        if (activeCipher?.id === variant.id && !investigationDirective.hidden) {
            checkpointStatus.textContent = "Archive evidence checkpoint: verified.";
        }
    } else {
        evidenceStatus.textContent = "";
    }
}
nextDestinationButton.addEventListener("click", () => {
    const destinationUrl = activeCipher?.investigationCheckpoint?.destinationUrl;
    if (!nextDestinationButton.disabled && destinationUrl) {
        window.open(destinationUrl, "_blank", "noopener,noreferrer");
    }
});
verifyEvidence.addEventListener("click", async () => {
    if (!engine || !activeCipher || activeCipher.investigationCheckpoint?.status !== "available") return;
    verifyEvidence.disabled = true;
    try {
        const result = await engine.recordInvestigationEvidence(mission.id, activeCipher.id, archiveReference.value);
        if (!result.valid) {
            evidenceStatus.textContent = result.reason === "incorrect"
                ? "Evidence not matched. Review the Archive records and try again."
                : "Decode the cipher before submitting evidence.";
        } else {
            archiveReference.value = "";
            renderJournal(result.state);
        }
    } catch (error) {
        reportError("Evidence could not be saved", error, evidenceStatus);
    } finally {
        verifyEvidence.disabled = archiveEvidenceControls.hidden;
    }
});
renderJournal(null);

async function restoreTransmission() {
    if (!engine) {
        return;
    }

    try {
        const restored = await engine.restore();
        if (restored.transmission?.missionId === mission.id) {
            renderTransmission(restored.transmission, restored.cipherVariant);
        }
        renderJournal(restored.state);
    } catch (error) {
        reportError("Saved transmission could not be restored", error, transmissionStatus);
    }
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) {
        return;
    }
    if (!engine) {
        transmissionStatus.textContent = "Mission storage is unavailable; transmission was not saved.";
        return;
    }

    const answers = Object.fromEntries(new FormData(form));
    try {
        const transmission = await engine.generate(mission.id, answers);
        renderTransmission(transmission, transmission.cipherVariant);
        transmissionStatus.textContent = "Transmission generated and saved";
        const restored = await engine.restore();
        renderJournal(restored.state, transmission.cipherVariant?.id);
    } catch (error) {
        if (error instanceof MissionInputError) {
            transmissionStatus.textContent = error.message;
            return;
        }
        reportError("Transmission could not be saved", error, transmissionStatus);
    }
});

form.addEventListener("reset", (event) => {
    event.preventDefault();
    if (!engine) {
        transmissionStatus.textContent = "Mission storage is unavailable; saved transmission was not cleared.";
        return;
    }

    void engine.resetCurrentTransmission()
        .then((state) => {
            for (const input of form.querySelectorAll("input")) {
                input.value = "";
            }
            renderNarrativePlaceholder();
            storyOutput.classList.remove("has-transmission");
            transmissionStatus.textContent = "Awaiting input";
            renderCipherUnavailable("Generate a Dissent transmission to reveal an approved cipher.");
            archiveReference.value = "";
            evidenceStatus.textContent = "";
            renderJournal(state);
        })
        .catch((error) => {
            reportError("Transmission could not be reset", error, transmissionStatus);
        });
});

cipherValidationButton.addEventListener("click", async () => {
    if (!engine || !activeCipher) {
        return;
    }
    if (!cipherTranslation.value.trim()) {
        cipherValidationStatus.textContent = "Enter a translation before validating the cipher.";
        return;
    }

    cipherValidationButton.disabled = true;
    cipherValidationStatus.textContent = "Checking translation locally...";
    try {
        const result = await engine.validateAndRecordTranslation(
            mission.id,
            activeCipher.id,
            cipherTranslation.value,
        );
        if (!result.valid) {
            cipherValidationStatus.textContent = "Translation not matched. Study the Codexus and try again.";
            return;
        }

        const validatedCipher = activeCipher;
        renderCipher(validatedCipher, true);
        cipherValidationStatus.textContent = `Translation validated: ${validatedCipher.expectedTranslation}.`;
        renderJournal(result.state);
    } catch (error) {
        reportError("Cipher validation could not run", error, cipherValidationStatus);
    } finally {
        cipherValidationButton.disabled = !activeCipher;
    }
});

void restoreTransmission();
