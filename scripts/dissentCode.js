import { createMissionEngine, createLocalStorageRepository, MissionInputError } from "./missionEngine.js";
import { missionRegistry } from "./missionRegistry.js";

const mission = missionRegistry.factions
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
        missionRegistry,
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
    cipherMessage.textContent = "";
    investigationDirective.hidden = true;
    investigationDirectiveText.textContent = "";
    pathwayList.replaceChildren();
    evidenceList.replaceChildren();
    checkpointStatus.textContent = "";
    futureMissionStatus.textContent = "";
    cipherTranslation.value = "";
    cipherTranslation.disabled = true;
    cipherValidationButton.disabled = true;
    cipherValidationStatus.textContent = "";
}

renderCipherUnavailable("Generate a Dissent transmission to reveal D-001.");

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
    cipherClassification.textContent = `${variant.difficulty} / ${variant.classification}`;
    cipherMessage.textContent = variant.encodedMessage;
    investigationDirective.hidden = !isValidated;
    if (isValidated) {
        renderInvestigationDirective(variant);
    }
    cipherTranslation.disabled = false;
    cipherValidationButton.disabled = false;
}

function renderInvestigationDirective(variant) {
    investigationDirectiveText.textContent = variant.investigationDirective;
    renderList(pathwayList, variant.investigationPathway);
    renderList(evidenceList, variant.evidenceRequirements);
    checkpointStatus.textContent = `Archive evidence checkpoint: ${variant.investigationCheckpoint.title} — pending integration.`;
    futureMissionStatus.textContent = `${variant.followUpMission.title}: pending integration.`;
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
    storyOutput.textContent = transmission.narrative;
    storyOutput.classList.add("has-transmission");
    transmissionStatus.textContent = "Transmission restored";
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

async function restoreTransmission() {
    if (!engine) {
        return;
    }

    try {
        const restored = await engine.restore();
        if (restored.transmission?.missionId === mission.id) {
            renderTransmission(restored.transmission, restored.cipherVariant);
        }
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
        .then(() => {
            for (const input of form.querySelectorAll("input")) {
                input.value = "";
            }
            storyOutput.textContent = initialStory;
            storyOutput.classList.remove("has-transmission");
            transmissionStatus.textContent = "Awaiting input";
            renderCipherUnavailable("Generate a Dissent transmission to reveal D-001.");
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

        renderCipher(activeCipher, true);
        cipherValidationStatus.textContent = "Translation validated: Unity. Investigation progress is saved locally; the archive destination is pending integration.";
    } catch (error) {
        reportError("Cipher validation could not run", error, cipherValidationStatus);
    } finally {
        cipherValidationButton.disabled = !activeCipher;
    }
});

void restoreTransmission();
