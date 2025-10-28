// src/commands/dev_grind.ts
import {
  CommandInteraction,
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ButtonInteraction,
  EmbedBuilder,
  ComponentType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ModalSubmitInteraction, // Use 'type' for type-only import
  MessageFlags,
} from "discord.js"

import { GoogleGenerativeAI } from "@google/generative-ai"

// Correct import paths with .js extension
import ChallengeModel from "../models/Challenge.model.js"
import UserModel from "../models/User.model.js"

// --- 1. CONFIGURE GEMINI ---
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string)
const gemini = genAI.getGenerativeModel({ model: "gemini-2.5-flash" })

// --- 2. THE SLASH COMMAND ---
export const command = new SlashCommandBuilder()
  .setName("dev_grind")
  .setDescription("Start a new development challenge.")

export const execute = async (interaction: CommandInteraction) => {
  // Defer ephemerally
  await interaction.deferReply({ flags: MessageFlags.Ephemeral })

  try {
    // --- 3. THE AI PROMPT ---
    // --- 3. THE AI PROMPT (Adding "What's the Output?" with Modal) ---
    const topics = [
      // Rust Basics
      "Rust Ownership",
      "Rust Borrowing",
      "Rust Lifetimes",
      "Rust Structs vs Enums",
      "Rust Traits",
      "Rust Generics",
      "Rust Error Handling (Result/Option)",
      "Rust Closures",
      "Rust Iterators",
      "Rust Pattern Matching",
      "Rust Standard Library (Vec, HashMap, String)",
      "Rust Shadowing",
      // Solana Basics
      "Solana Accounts Model",
      "Solana Transactions",
      "Solana Instructions",
      "Solana Rent",
      "Solana Program Derived Addresses (PDAs)",
      "Solana Cross-Program Invocation (CPI)",
      "Solana System Program",
      "Solana Token Program (SPL)",
      "Solana Metaplex NFTs",
      // Anchor Specifics
      "Anchor Accounts Struct",
      "Anchor #[program]",
      "Anchor Constraints",
      "Anchor CPI Calls",
      "Anchor PDAs",
      "Anchor Error Handling",
      "Anchor Events",
    ]

    // Added 'whats_the_output'
    const formats = [
      "find_the_bug",
      "multiple_choice",
      "whats_the_output",
      "syntax_error",
      "conceptual_question",
    ]

    const randomTopic = topics[Math.floor(Math.random() * topics.length)]
    const randomFormat = formats[Math.floor(Math.random() * formats.length)]

    // --- Specific instructions based on format ---
    let formatSpecificInstructions = ""
    let interactionType = "buttons" // Default to buttons

    if (randomFormat === "whats_the_output") {
      formatSpecificInstructions = `
          - Generate a tricky Rust code snippet (under 15 lines) that uses concepts like ownership, borrowing, lifetimes, or shadowing.
          - The code MUST produce a single, distinct output via \`println!\`.
          - The \`question_text\` should ask the user "What will this code print?".
          - The \`interaction.type\` MUST be "modal".
          - The \`interaction.options\` array MUST be empty.
          - The \`solution.correct_answer\` MUST be the exact string output by the \`println!\` macro (without quotes unless the output itself has quotes).
        `
      interactionType = "modal" // Set interaction type for this format
    } else if (randomFormat === "find_the_bug") {
      formatSpecificInstructions = `
          - Generate a Rust, Solana, or Anchor code snippet (under 20 lines) containing ONE subtle but significant bug (e.g., logic error, security flaw, misuse of API).
          - The \`question_text\` should ask the user to identify the bug.
          - The \`interaction.type\` MUST be "buttons".
          - Provide 3-4 \`interaction.options\`: one correct description of the bug, and 2-3 plausible incorrect options.
          - The \`solution.correct_answer\` MUST be the label of the correct option.
        `
    }
    // Add more 'else if' blocks here for other formats later (syntax_error, conceptual_question etc.)
    else {
      // Default/Fallback for other types (can refine later)
      formatSpecificInstructions = `
          - Ask a conceptual multiple-choice question about the topic.
          - The \`interaction.type\` MUST be "buttons".
          - Provide 3-4 \`interaction.options\`: one correct, 2-3 incorrect.
          - The \`solution.correct_answer\` MUST be the label of the correct option.
        `
    }

    const prompt = `
        You are Solana Sentinel. Generate one coding challenge.

        **Constraints:**
        1.  **Topic Focus**: The challenge must be primarily about **${randomTopic}**.
        2.  **Challenge Format**: The challenge format must be **${randomFormat}**.
        3.  **Difficulty**: Aim for 'Medium' difficulty.
        4.  **Code Length (If applicable)**: Prefer concise code snippets (under 15-20 lines) focusing on the core concept.
        ${formatSpecificInstructions}

        **Output Format:**
        Respond ONLY with a single minified JSON object in this exact format. Ensure all strings are properly escaped for JSON.
        {
          "topic": "${randomTopic}",
          "difficulty": "Medium",
          "challenge_type": "${randomFormat}",
          "question_text": "STRING",
          "code_block": "STRING (Optional, use \\n for newlines)",
          "interaction": {
            "type": "${interactionType}",
            "options": [
              // Include options ONLY if type is 'buttons'
              // { "label": "STRING (Max 80 chars)", "is_correct": BOOLEAN }
            ]
          },
          "solution": {
            "correct_answer": "STRING", // Exact output string for 'whats_the_output', correct label for 'buttons'
            "explanation": "STRING"
          }
        }
      `

    // --- 4. CALL THE AI ---
    const result = await gemini.generateContent(prompt)
    const responseText = result.response.text()
    const jsonMatch = responseText.match(/\{.*\}/s)
    if (!jsonMatch) {
      console.error("Raw AI Response (invalid JSON):", responseText)
      throw new Error("AI response did not contain valid JSON.")
    }
    const cleanedJson = jsonMatch[0]
    const challengeData = JSON.parse(cleanedJson)

    // --- 5. SAVE THE CHALLENGE TO MONGODB ---
    const savedChallenge = await ChallengeModel.create(challengeData)
    const challengeId = savedChallenge.id

    // --- 6. BUILD THE DISCORD MESSAGE ---
    const embed = new EmbedBuilder()
      .setTitle(`New Challenge: ${challengeData.topic}`)
      .setDescription(challengeData.question_text)
      .setColor(0x0099ff)

    if (challengeData.code_block) {
      const code = challengeData.code_block
      const maxLen = 1000
      if (code.length <= maxLen) {
        embed.addFields({ name: "Code", value: `\`\`\`rust\n${code}\n\`\`\`` })
      } else {
        let remainingCode = code
        let part = 1
        while (remainingCode.length > 0 && part <= 5) {
          const chunk = remainingCode.substring(0, maxLen)
          remainingCode = remainingCode.substring(maxLen)
          embed.addFields({
            name: part === 1 ? "Code (Part 1)" : `Code (Part ${part})`,
            value: `\`\`\`rust\n${chunk}\n\`\`\``,
          })
          part++
        }
        if (remainingCode.length > 0) {
          embed.addFields({
            name: "Code (continued...)",
            value: "... (Code truncated)",
          })
        }
      }
    }

    // --- 7. BUILD THE INTERACTION UI ---
    const row = new ActionRowBuilder<ButtonBuilder>()
    if (challengeData.interaction.type === "buttons") {
      challengeData.interaction.options.forEach(
        (option: any, index: number) => {
          const maxLength = 55 // Stricter length limit
          const label =
            option.label.length > maxLength
              ? option.label.substring(0, maxLength - 3) + "..."
              : option.label
          row.addComponents(
            new ButtonBuilder()
              .setCustomId(`grind_solve_${challengeId}_${index}`)
              .setLabel(label)
              .setStyle(ButtonStyle.Primary)
          )
        }
      )
      // Add reveal button for button interactions
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`grind_reveal_${challengeId}`)
          .setLabel("Reveal Answer")
          .setStyle(ButtonStyle.Secondary)
      )
    } else if (challengeData.interaction.type === "modal") {
      const solveButton = new ButtonBuilder()
        .setCustomId(`grind_modal_${challengeId}`)
        .setLabel("Submit Answer")
        .setStyle(ButtonStyle.Success)
      const revealButton = new ButtonBuilder()
        .setCustomId(`grind_reveal_${challengeId}`)
        .setLabel("Reveal Answer")
        .setStyle(ButtonStyle.Secondary)
      row.addComponents(solveButton, revealButton)
    } else {
      console.error("Unknown interaction type:", challengeData.interaction.type)
      throw new Error("Could not display challenge interaction.") // Throw error to be caught below
    }

    // Edit the deferred reply (which is ephemeral)
    await interaction.editReply({ embeds: [embed], components: [row] })
  } catch (error) {
    console.error("Failed to generate challenge:", error)
    // Edit the deferred reply with an error message
    let userMessage =
      "Sorry, I had trouble creating a challenge. Please try again!"
    if (error instanceof Error) {
      if (error.message.includes("503 Service Unavailable")) {
        userMessage =
          "Sorry, the AI model seems overloaded right now. Please try again in a moment."
      } else if (error.message.includes("did not contain valid JSON")) {
        userMessage =
          "Sorry, the AI gave an unexpected response format. Please try again."
      } else if (
        error.message.includes("Could not display challenge interaction")
      ) {
        userMessage =
          "Sorry, the AI generated an invalid challenge type. Please try again."
      }
    }
    await interaction.editReply({
      content: userMessage,
      embeds: [],
      components: [],
    }) // Clear embeds/components on error
  }
}

// --- 8. THE BUTTON HANDLER ---
export const handleButtonInteraction = async (
  interaction: ButtonInteraction
) => {
  const parts = interaction.customId.split("_")
  const action = parts[1]
  const challengeId = parts[2]

  const challenge = await ChallengeModel.findById(challengeId)

  if (!challenge) {
    // Reply ephemerally if challenge not found
    return interaction.reply({
      content: "This challenge has expired or is invalid.",
      flags: MessageFlags.Ephemeral,
    })
  }

  // --- Disable buttons logic ---
  // We'll attempt to disable buttons safely, but prioritize replying
  let buttonsDisabledSuccessfully = false
  const originalMessage = interaction.message
  if (originalMessage && originalMessage.components.length > 0) {
    const firstRow = originalMessage.components[0]
    // **FIX**: Use the correct type-safe loop here
    if (firstRow) {
      const disabledRow = new ActionRowBuilder<ButtonBuilder>()
      for (const component of (firstRow as any).components) {
        if (component.type === ComponentType.Button) {
          disabledRow.addComponents(
            ButtonBuilder.from(component).setDisabled(true)
          )
        }
      }
      try {
        await originalMessage.edit({ components: [disabledRow] })
        buttonsDisabledSuccessfully = true // Mark as successful
      } catch (e) {
        console.warn(
          "Failed to disable buttons (maybe already disabled or message deleted):",
          e
        )
      }
    }
  }
  // --- End disable buttons logic ---

  if (action === "solve") {
    // User tried to solve via button click
    const answerIndexStr = parts[3]
    if (typeof answerIndexStr === "undefined") {
      return interaction.reply({
        content: "Error: Invalid answer format.",
        flags: MessageFlags.Ephemeral,
      })
    }
    const answerIndex = parseInt(answerIndexStr, 10)
    const chosenOption = challenge.interaction.options[answerIndex]
    if (!chosenOption) {
      console.error(
        `Invalid answer index: ${answerIndex} for challenge ${challengeId}`
      )
      return interaction.reply({
        content: "An error occurred with your selection.",
        flags: MessageFlags.Ephemeral,
      })
    }

    if (chosenOption.is_correct) {
      // CORRECT
      let user
      try {
        user = await UserModel.findOneAndUpdate(
          { userId: interaction.user.id },
          { $inc: { devPoints: 2, grindsSolved: 1 } },
          { upsert: true, new: true }
        )
      } catch (dbError) {
        console.error("DB error awarding points:", dbError)
        return interaction.reply({
          content:
            "Correct! But there was a database error saving your points.",
          flags: MessageFlags.Ephemeral,
        })
      }

      if (!user) {
        return interaction.reply({
          content: "Correct! But couldn't find/update your user data.",
          flags: MessageFlags.Ephemeral,
        })
      }
      // Reply publicly for correct answer
      await interaction.reply({
        content: `**Correct!** ${interaction.user} solved the challenge and earned 2 Dev Points! (Now ${user.devPoints} total)\n*Explanation:* ${challenge.solution.explanation}`,
        // flags: undefined // No flags means public reply
      })
    } else {
      // WRONG
      await interaction.reply({
        content: `**Not quite!** The correct answer was: **${challenge.solution.correct_answer}**\n\n*Explanation:* ${challenge.solution.explanation}`,
        flags: MessageFlags.Ephemeral,
      })
    }
  } else if (action === "reveal") {
    // User clicked reveal
    // Reply ephemerally
    await interaction.reply({
      content: `The correct answer was: **${challenge.solution.correct_answer}**\n\n*Explanation:* ${challenge.solution.explanation}\n\nNo points awarded. Keep grinding!`,
      flags: MessageFlags.Ephemeral,
    })
  } else if (action === "modal") {
    // User clicked button to trigger modal
    const modal = new ModalBuilder()
      .setCustomId(`grind_submit_${challengeId}`)
      .setTitle("Submit Your Answer")
    const answerInput = new TextInputBuilder()
      .setCustomId("answerInput")
      .setLabel("What is the exact output of the code?")
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
    const firstActionRow =
      new ActionRowBuilder<TextInputBuilder>().addComponents(answerInput)
    modal.addComponents(firstActionRow)
    await interaction.showModal(modal)
    // We don't disable buttons here, let the modal submit handler do it
  }
}

// --- 9. MODAL SUBMIT HANDLER ---
export const handleModalSubmit = async (
  interaction: ModalSubmitInteraction
) => {
  // Defer ephemerally immediately
  await interaction.deferReply({ flags: MessageFlags.Ephemeral })

  const parts = interaction.customId.split("_")
  const challengeId = parts[2]
  const submittedAnswer = interaction.fields.getTextInputValue("answerInput")
  const challenge = await ChallengeModel.findById(challengeId)

  if (!challenge) {
    return interaction.editReply({
      content: "This challenge seems to have expired.",
    })
  }

  // --- Disable buttons on original message (Best effort) ---
  const originalMessage = interaction.message
  if (originalMessage && originalMessage.components.length > 0) {
    const firstRow = originalMessage.components[0]
    // **FIX**: Use the correct type-safe loop here
    if (firstRow) {
      const disabledRow = new ActionRowBuilder<ButtonBuilder>()
      for (const component of (firstRow as any).components) {
        if (component.type === ComponentType.Button) {
          disabledRow.addComponents(
            ButtonBuilder.from(component).setDisabled(true)
          )
        }
      }
      try {
        await originalMessage.edit({ components: [disabledRow] })
      } catch (e) {
        console.warn(
          "Failed to disable buttons on modal submit (maybe already disabled or message deleted):",
          e
        )
      }
    }
  }
  // --- End disable buttons logic ---

  // Compare submitted answer
  if (submittedAnswer === challenge.solution.correct_answer) {
    // CORRECT!
    let user
    try {
      user = await UserModel.findOneAndUpdate(
        { userId: interaction.user.id },
        { $inc: { devPoints: 2, grindsSolved: 1 } },
        { upsert: true, new: true }
      )
    } catch (dbError) {
      console.error("DB error awarding points:", dbError)
      return interaction.editReply({
        content: "Correct! But there was a database error saving your points.",
      })
    }

    if (!user) {
      return interaction.editReply({
        content: "Correct! But couldn't find/update your user data.",
      })
    }

    // Edit the ephemeral reply first with details
    await interaction.editReply({
      content: `**Correct!** The output is exactly \`${submittedAnswer}\`.\n\n*Explanation:* ${challenge.solution.explanation}\n\nYou earned 2 Dev Points! You now have ${user.devPoints} points.`,
    })
    // Then send a public follow-up
    await interaction.followUp({
      content: `**Correct!** ${interaction.user} solved the challenge and earned 2 Dev Points!`,
      // flags: undefined // No flags means public
    })
  } else {
    // WRONG!
    await interaction.editReply({
      content: `**Not quite!** You submitted: \`${submittedAnswer}\`\nThe correct answer was: \`${challenge.solution.correct_answer}\`\n\n*Explanation:* ${challenge.solution.explanation}`,
    })
  }
}
