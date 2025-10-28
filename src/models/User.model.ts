// src/models/User.model.ts
import mongoose, { Schema, Document } from "mongoose"

// A TypeScript "interface" that defines what a User object looks like
export interface IUser extends Document {
  userId: string
  devPoints: number
  grindsSolved: number
  dailiesSolved: number
}

// The Mongoose "Schema" that defines the rules for the database
const UserSchema: Schema = new Schema({
  userId: { type: String, required: true, unique: true },
  devPoints: { type: Number, default: 0 },
  grindsSolved: { type: Number, default: 0 },
  dailiesSolved: { type: Number, default: 0 },
})

// Create and export the "Model", which is our tool to interact with the "users" collection
export default mongoose.model<IUser>("User", UserSchema)
