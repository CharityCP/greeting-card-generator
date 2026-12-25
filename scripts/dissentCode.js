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
const cipherMessage = document.querySelector("#cipher-message");
const pathwayList = document.querySelector("#investigation-pathway");
const evidenceList = document.querySelector("#evidence-requirements");
const cipherTranslation = document.querySelector("#cipher-translation");
const cipherValidationButton = document.querySelector("#validate-cipher");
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
    || !(cipherMessage instanceof HTMLParagraphElement)
    || !(pathwayList instanceof HTMLOListElement)
    || !(evidenceList instanceof HTMLUListElement)
    || !(cipherTranslation instanceof HTMLTextAreaElement)
    || !(cipherValidationButton instanceof HTMLButtonElement)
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

function renderCipherUnavailable(message) {
    activeCipher = null;
    cipherDetails.hidden = true;
    cipherAvailability.hidden = false;
    cipherAvailability.textContent = message;
    cipherMessage.textContent = "";
    pathwayList.replaceChildren();
    evidenceList.replaceChildren();
    cipherTranslation.value = "";
    cipherTranslation.disabled = true;
    cipherValidationButton.disabled = true;
    cipherValidationStatus.textContent = "";
    cipherStatus.textContent = "Authorship pending";
}

renderCipherUnavailable("No approved cipher variants are available for this mission yet.");

function renderCipher(variant) {
    if (!variant) {
        renderCipherUnavailable("Approved cipher variants are not yet available for this mission.");
        return;
    }

    activeCipher = variant;
    cipherStatus.textContent = "Cipher assigned";
    cipherAvailability.hidden = true;
    cipherDetails.hidden = false;
    cipherMessage.textContent = variant.encodedMessage;
    renderList(pathwayList, variant.investigationPathway);
    renderList(evidenceList, variant.evidenceRequirements);
    cipherTranslation.disabled = false;
    cipherValidationButton.disabled = false;
    cipherValidationStatus.textContent = "";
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
    renderCipher(cipherVariant);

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
            renderCipherUnavailable("Approved cipher variants are not yet available for this mission.");
        })
        .catch((error) => {
            reportError("Transmission could not be reset", error, transmissionStatus);
        });
});

cipherValidationButton.addEventListener("click", () => {
    if (!engine || !activeCipher) {
        return;
    }
    try {
        const matches = engine.validateTranslation(mission.id, activeCipher.id, cipherTranslation.value);
        cipherValidationStatus.textContent = matches
            ? "Local translation match. This does not authorize mission access."
            : "No local match. Check the translation and try again.";
    } catch (error) {
        reportError("Cipher validation could not run", error, cipherValidationStatus);
    }
});

void restoreTransmission();
