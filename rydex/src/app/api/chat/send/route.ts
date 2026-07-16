import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import ChatMessage from "@/models/chatMessage.model";

const ALLOWED_SENDERS = ["user", "driver"];

export async function POST(req:Request){

 await connectDb()

 const {rideId,text,sender}=await req.json()

 if (!ALLOWED_SENDERS.includes(sender)) {
  return NextResponse.json(
   { success:false, message:"Invalid sender" },
   { status:400 }
  )
 }

 const msg=await ChatMessage.create({
  rideId,
  text,
  sender
 })

 return NextResponse.json({
  success:true,
  message:msg
 })
}