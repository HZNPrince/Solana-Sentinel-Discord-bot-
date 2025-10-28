// src/register-commands.ts
import { REST, Routes } from "discord.js"
import "dotenv/config"

const commands = [
  {
    name: "dev_info",
    description: "Get information about the Solana Sentinel bot.",
  },
  {
    name: "dev_grind",
    description: "Start a new development challenge.",
  },
  {
    // <-- ADD THIS OBJECT
    name: "dev_stats",
    description: "Shows your developer stats card.",
    options: [
      {
        name: "user",
        description: "The user to get stats for (defaults to you)",
        type: 6, // Type 6 is "USER"
        required: false,
      },
    ],
  },
  // ... add your /dev_stats and /dev_help commands here later
]

const token = process.env.DISCORD_TOKEN
const clientId = process.env.CLIENT_ID
const guildId = process.env.GUILD_ID

if (!token || !clientId || !guildId) {
  throw new Error("Missing environment variables for command registration!")
}

const rest = new REST({ version: "10" }).setToken(token)

;(async () => {
  try {
    console.log("Started refreshing application (/) commands.")

    await rest.put(
      // We register commands to one specific server (our test server)
      // This is much faster than global registration.
      Routes.applicationGuildCommands(clientId, guildId),
      { body: commands }
    )

    console.log("Successfully reloaded application (/) commands.")
  } catch (error) {
    console.error(error)
  }
})()
