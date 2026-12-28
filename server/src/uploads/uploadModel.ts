import mongoose, { type InferSchemaType } from "mongoose";

const uploadSchema = new mongoose.Schema(
  {
    storedName: { type: String, required: true, unique: true },
    ownerId: { type: String, required: true, index: true },
    fileName: { type: String, required: true, maxlength: 180 },
    fileType: { type: String, enum: ["pdf", "doc", "text"], required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
  },
  { timestamps: true },
);

export type UploadDocument = InferSchemaType<typeof uploadSchema>;

export const Upload = mongoose.model("Upload", uploadSchema);
