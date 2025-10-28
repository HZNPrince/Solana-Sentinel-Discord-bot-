// src/commands/dev_info.ts
import { CommandInteraction, SlashCommandBuilder } from "discord.js"

export const command = new SlashCommandBuilder()
  .setName("dev_info")
  .setDescription("Get information about the Solana Sentinel bot.")

export const execute = async (interaction: CommandInteraction) => {
  await interaction.reply(
    "I am Solana Sentinel. My purpose is to help you master Solana development through challenges and AI-powered help."
  )
}
