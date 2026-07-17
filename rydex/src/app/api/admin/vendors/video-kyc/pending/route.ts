import { NextResponse } from "next/server";
import { auth } from "@/auth";

import connectDB from "@/lib/db";
import User from "@/models/user.model";

export async function GET() {
  try {
    /* ---------- AUTH ---------- */
    const session = await auth();
    if (!session?.user?.id || session.user.role !== "admin") {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    await connectDB();

    const vendors = await User.find({
      role: "vendor",
      videoKycStatus: { $in: ["pending", "in_progress"] },
    }).select("-password");

    return NextResponse.json(vendors);
  } catch (error) {
    console.error("Failed to fetch pending video KYC vendors:", error);
    return NextResponse.json(
      { message: "Failed to fetch pending vendors" },
      { status: 500 }
    );
  }
}