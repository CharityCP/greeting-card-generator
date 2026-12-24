const form = document.querySelector("#madlib-form");
const storyOutput = document.querySelector("#story-output");
const transmissionStatus = document.querySelector("#transmission-status");
const initialOutput = "Complete all transmission parameters, then generate your story.";

if (
    !(form instanceof HTMLFormElement)
    || !(storyOutput instanceof HTMLDivElement)
    || !(transmissionStatus instanceof HTMLParagraphElement)
) {
    throw new Error("Mission terminal elements are missing.");
}

form.addEventListener("submit", (event) => {
    event.preventDefault();

    const answers = Object.fromEntries(new FormData(form));

    storyOutput.textContent =
        `Long after the world had been destroyed, the last survivors lived among the ruins of ${answers.apocalypticLocation}. `
        + `The forces of good, led by ${answers.hero}, a brave warrior carrying the ${answers.artifact}. `
        + `Their great enemy was ${answers.villain}, the ruler of the ${answers.adjective1} empire. `
        + `"Today our world ends!" shouted ${answers.villain}. `
        + `${answers.hero} stepped forward. `
        + `"I will never let you destroy what remains of humanity." `
        + `The battle began. ${answers.hero} raced into the fight in a ${answers.vehicleType}, `
        + `while a ${answers.alienCreature} blocked the path. `
        + `The hero began ${answers.verbIng} across the battlefield, while ${answers.pluralNoun} flew through the air. `
        + `Suddenly, a massive ${answers.explosion} rocked the ground. `
        + `"${answers.battleCall}!" yelled ${answers.hero}, using a mysterious ${answers.futureTech}. `
        + `The hero managed to ${answers.verb1} directly toward the enemy fortress. `
        + `But ${answers.villain} was waiting. `
        + `The villain raised a ${answers.sciFiWeapon} and fired. ${answers.soundEffect}! `
        + `The blast struck ${answers.hero} in the ${answers.bodyPart}, knocking them to the ground. `
        + `"You're finished!" laughed ${answers.villain}. `
        + `But the hero stood back up. `
        + `With an expression of ${answers.adjective2}, ${answers.hero} raised the ${answers.artifact} `
        + `and it began to glow with ${answers.adjective4} energy. `
        + `The villain charged. The hero charged. `
        + `Both sides ${answers.verb2} toward each other as the entire battlefield shook. `
        + `Then came the final ${answers.explosion}. `
        + `When the smoke cleared, only the heroic warrior remained standing. `
        + `The forces of evil had been defeated. `
        + `The survivors looked toward the ruined sky as the hero declared, `
        + `"Even after the end of the world, there is still hope." `
        + `And for the first time in generations, humanity believed that the future could be ${answers.adjective3}.`;

    storyOutput.classList.add("has-transmission");
    transmissionStatus.textContent = "Transmission generated";
});

form.addEventListener("reset", () => {
    storyOutput.textContent = initialOutput;
    storyOutput.classList.remove("has-transmission");
    transmissionStatus.textContent = "Awaiting input";
});
