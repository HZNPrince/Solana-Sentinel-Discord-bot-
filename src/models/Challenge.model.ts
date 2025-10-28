// src/models/Challenge.model.ts
import mongoose, { Schema, Document } from "mongoose"

// --- Define the shape of our data with TypeScript Interfaces ---

interface IOption {
  label: string
  is_correct: boolean
}

interface IInteraction {
  type: string
  options: IOption[]
}

interface ISolution {
  correct_answer: string
  explanation: string
}

export interface IChallenge extends Document {
  topic: string
  difficulty: string
  challenge_type: string
  question_text: string
  code_block?: string // The ? makes it optional
  interaction: IInteraction
  solution: ISolution
  createdAt: Date
}

// --- Define the rules for Mongoose ---

const OptionSchema: Schema = new Schema(
  {
    label: { type: String, required: true },
    is_correct: { type: Boolean, required: true },
  },
  { _id: false }
) // _id: false stops Mongoose from adding an ID to sub-documents

const InteractionSchema: Schema = new Schema(
  {
    type: { type: String, required: true },
    options: { type: [OptionSchema], required: true },
  },
  { _id: false }
)

const SolutionSchema: Schema = new Schema(
  {
    correct_answer: { type: String, required: true },
    explanation: { type: String, required: true },
  },
  { _id: false }
)

const ChallengeSchema: Schema = new Schema({
  topic: { type: String, required: true },
  difficulty: { type: String, required: true },
  challenge_type: { type: String, required: true },
  question_text: { type: String, required: true },
  code_block: { type: String }, // optional code
  interaction: { type: InteractionSchema, required: true },
  solution: { type: SolutionSchema, required: true },
  createdAt: { type: Date, default: Date.now, expires: 3600 },
})

// Now, when we find a 'Challenge', TypeScript will know the *exact* shape
// of 'interaction' and 'solution', fixing the 'unknown' error.
export default mongoose.model<IChallenge>("Challenge", ChallengeSchema)
