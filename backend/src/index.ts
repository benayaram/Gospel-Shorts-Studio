import "dotenv/config";
import mongoose from "mongoose";
import { app } from "./app.js";
if (process.env.MONGODB_URI) await mongoose.connect(process.env.MONGODB_URI);
app.listen(Number(process.env.PORT || 4000));
