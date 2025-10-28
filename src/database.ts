import mongoose from "mongoose"
import "dotenv/config"

export const connectDatabase = async () => {
  const mongoUri = process.env.MONGO_URI

  if (!mongoUri) {
    console.error("MONGO_URI is not defined in your .env file!")
    process.exit(1)
  }

  try {
    await mongoose.connect(mongoUri)
    console.log(`Mongo DB connected, Successfully.`)
  } catch (error) {
    console.log(`Failed connecting to MongoDB:  ${error}`)
    process.exit(1)
  }
}
