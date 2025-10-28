// src/index.ts
import {
  Client,
  GatewayIntentBits,
  Collection,
  type Interaction,
  type CommandInteraction,
  type ButtonInteraction,
  ModalSubmitInteraction,
} from "discord.js"

import "dotenv/config" // Loads .env file
import { connectDatabase } from "./database.js" // Ensure .js extension is here if using NodeNext

// Import command logic (ensure .js extension for NodeNext)
import * as devGrind from "./commands/dev_grind.js"
import * as devInfo from "./commands/dev_info.js"
import * as devStats from "./commands/dev_stats.js" // Import dev_stats
import {
  handleButtonInteraction,
  handleModalSubmit,
} from "./commands/dev_grind.js" // Import the button handler

// Create the Discord "Client"
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds, // Required to see servers
    GatewayIntentBits.GuildMembers, // Needed for /dev_stats member info
  ],
})

// A Collection to store our commands
interface CommandModule {
  command: any // Using 'any' for simplicity, could be typed better
  execute: (interaction: CommandInteraction) => Promise<void>
  handleButtonInteraction?: (interaction: ButtonInteraction) => Promise<any> // Make optional for commands without buttons
}
const commands = new Collection<string, CommandModule>()

// Load commands into the Collection
commands.set(devGrind.command.name, devGrind)
commands.set(devInfo.command.name, devInfo)
commands.set(devStats.command.name, devStats) // Add devStats

// --- Event: Bot is Ready ---
client.once("clientReady", () => {
  // Use 'clientReady'
  if (client.user) {
    console.log(`Bot is online! Logged in as ${client.user.tag}`)
  }
})

// --- Event: User Interacts ---
// --- Event: User Interacts ---
client.on("interactionCreate", async (interaction: Interaction) => {
  console.log(
    `Received interaction: ${interaction.type} - Custom ID: ${
      "customId" in interaction ? interaction.customId : "N/A"
    }`
  )

  if (interaction.isChatInputCommand()) {
    // Slash Command
    const command = commands.get(interaction.commandName)
    if (!command) {
      console.error(`No command matching ${interaction.commandName} was found.`)
      return
    }

    try {
      await command.execute(interaction)
    } catch (error) {
      console.error(`Error executing ${interaction.commandName}:`, error)
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({
          content: "There was an error while executing this command!",
          ephemeral: true,
        })
      } else {
        await interaction.reply({
          content: "There was an error while executing this command!",
          ephemeral: true,
        })
      }
    }
  } else if (interaction.isButton()) {
    // Button Click
    const commandName = interaction.customId.split("_")[0]
    if (commandName === "grind") {
      try {
        // Call the button handler (which now includes modal triggering)
        await handleButtonInteraction(interaction)
      } catch (error) {
        console.error("Error handling dev_grind button:", error)
        // ... (error handling)
      }
    } else {
      console.warn(
        `Received button interaction with unknown prefix: ${interaction.customId}`
      )
    }
  } else if (interaction.isModalSubmit()) {
    // --- NEW: Handle Modal Submit ---
    const commandName = interaction.customId.split("_")[0] // e.g., "grind" from "grind_submit_..."

    // Specifically handle dev_grind modal submissions
    if (commandName === "grind") {
      try {
        // Call the new modal submit handler from dev_grind
        await handleModalSubmit(interaction)
      } catch (error) {
        console.error("Error handling dev_grind modal submit:", error)
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp({
            content: "There was an error processing your submission!",
            ephemeral: true,
          })
        } else {
          await interaction.reply({
            content: "There was an error processing your submission!",
            ephemeral: true,
          })
        }
      }
    } else {
      console.warn(
        `Received modal submit with unknown prefix: ${interaction.customId}`
      )
    }
  } // --- END OF NEW BLOCK ---
})

// --- Main Startup Logic ---
;(async () => {
  try {
    // Connect to database first
    await connectDatabase()

    // Log in to Discord
    const token = process.env.DISCORD_TOKEN
    if (!token) {
      throw new Error("DISCORD_TOKEN is not defined in your .env file!")
    }
    await client.login(token)

    console.log("Login attempt finished.")
  } catch (error) {
    console.error("Error during startup:", error)
    process.exit(1) // Exit if startup fails
  }
})()
