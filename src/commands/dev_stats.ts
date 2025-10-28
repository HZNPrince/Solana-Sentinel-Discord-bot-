// src/commands/dev_stats.ts
import {
  CommandInteraction,
  SlashCommandBuilder,
  AttachmentBuilder,
  GuildMember, // We need this to get "Member Since"
} from "discord.js"
import { createCanvas, loadImage, registerFont } from "canvas"
import UserModel from "../models/User.model.js"

// --- Command Definition ---
export const command = new SlashCommandBuilder()
  .setName("dev_stats")
  .setDescription("Shows your developer stats card.")
  .addUserOption((option) =>
    option
      .setName("user")
      .setDescription("The user to get stats for (defaults to you)")
      .setRequired(false)
  )

// --- Command Execution ---
export const execute = async (interaction: CommandInteraction) => {
  await interaction.deferReply()

  try {
    // 1. --- Get the User ---
    // Get the user from the command option, or default to the person who ran it
    const targetUser =
      (interaction as any).options.getUser("user") ?? interaction.user
    const member = interaction.member as GuildMember

    // 2. --- Fetch from Database ---
    // Find the user in our MongoDB. 'lean()' makes it a simple JS object, which is faster.
    let userData = await UserModel.findOne({ userId: targetUser.id }).lean()

    // If they're not in the DB, create a default entry for them
    if (!userData) {
      userData = {
        userId: targetUser.id,
        devPoints: 0,
        grindsSolved: 0,
        dailiesSolved: 0,
      } as any
    }

    // 3. --- Calculate Rank (The Tricky Part) ---
    // To get a rank, we count how many users have *more* points than this user.
    // If 0 users have more, the rank is #1.
    const rank = await UserModel.countDocuments({
      devPoints: { $gt: userData?.devPoints || 0 },
    })

    // 4. --- Define Our 5 Fields ---
    // Let's use the 5 fields we discussed
    const fields = [
      { label: "Dev Points", value: (userData?.devPoints || 0).toString() },
      {
        label: "Grinds Solved",
        value: (userData?.grindsSolved || 0).toString(),
      },
      {
        label: "Dailies Solved",
        value: (userData?.dailiesSolved || 0).toString(),
      },
      {
        label: "Total Solved",
        value: (
          (userData?.grindsSolved || 0) + (userData?.dailiesSolved || 0)
        ).toString(),
      },
      {
        label: "Member Since",
        value: member.joinedAt ? member.joinedAt.toLocaleDateString() : "N/A",
      },
    ]

    // 5. --- Setup The Canvas ---
    const canvasWidth = 800
    const canvasHeight = 300
    const canvas = createCanvas(canvasWidth, canvasHeight)
    const ctx = canvas.getContext("2d") // 'ctx' is our "paintbrush"

    // --- Draw Background ---
    ctx.fillStyle = "#23272A" // Dark Discord color
    ctx.fillRect(0, 0, canvasWidth, canvasHeight)

    // You could also load a background image:
    // const background = await loadImage('path/to/your/background.png');
    // ctx.drawImage(background, 0, 0, canvasWidth, canvasHeight);

    // --- Draw Profile Picture ---
    const pfpUrl = targetUser.displayAvatarURL({ extension: "png", size: 128 })
    const pfp = await loadImage(pfpUrl)

    // Draw a circular mask for the PFP
    ctx.save()
    ctx.beginPath()
    ctx.arc(100, 100, 64, 0, Math.PI * 2, true) // (x, y, radius, startAngle, endAngle)
    ctx.clip()
    ctx.drawImage(pfp, 36, 36, 128, 128) // (img, x, y, width, height)
    ctx.restore()

    // --- Draw Username ---
    ctx.fillStyle = "#FFFFFF" // White text
    ctx.font = "bold 36px Arial"
    ctx.fillText(targetUser.username, 200, 100)

    // --- Draw Rank ---
    ctx.fillStyle = "#B9BBBE" // Grey text
    ctx.font = "28px Arial"
    ctx.fillText(`#${rank + 1}`, 200, 140) // +1 because rank is 0-indexed

    // --- Draw a Divider Line ---
    ctx.strokeStyle = "#FFFFFF"
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(40, 200)
    ctx.lineTo(canvasWidth - 40, 200)
    ctx.stroke()

    // --- Draw The 5 Fields ---
    ctx.fillStyle = "#FFFFFF"
    ctx.font = "24px Arial"
    const fieldXStart = 60
    const fieldY = 250
    const fieldSpacing = (canvasWidth - 100) / 5 // Space them out evenly

    for (let i = 0; i < fields.length; i++) {
      const field = fields[i]
      const xPos = fieldXStart + i * fieldSpacing

      // Draw the value
      ctx.textAlign = "center"
      ctx.fillText(field?.value || "", xPos, fieldY)

      // Draw the label above it
      ctx.font = "20px Arial"
      ctx.fillStyle = "#B9BBBE"
      ctx.fillText(field?.label || "", xPos, fieldY - 30)

      // Reset font for next loop
      ctx.font = "24px Arial"
      ctx.fillStyle = "#FFFFFF"
    }

    // 6. --- Send The Final Image ---
    // Convert the canvas to a buffer
    const buffer = canvas.toBuffer("image/png")
    // Create a Discord attachment
    const attachment = new AttachmentBuilder(buffer, { name: "stats-card.png" })

    await interaction.editReply({ files: [attachment] })
  } catch (error) {
    console.error("Error generating stats card:", error)
    await interaction.editReply(
      "Sorry, I had trouble creating your stats card."
    )
  }
}
