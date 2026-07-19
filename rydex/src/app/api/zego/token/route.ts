import { NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import crypto from "crypto";

function generateToken04(
  appID: number,
  userID: string,
  serverSecret: string,
  effectiveTimeInSeconds: number,
  payload = ""
) {
  const version = "04";
  const nonce = Math.floor(Math.random() * 2147483647);
  const createTime = Math.floor(Date.now() / 1000);
  const expireTime = createTime + effectiveTimeInSeconds;

  const jsonObject = {
    app_id: appID,
    user_id: userID,
    nonce,
    ctime: createTime,
    expire: expireTime,
    payload,
  };

  const jsonStr = JSON.stringify(jsonObject);

  const hash = crypto
    .createHmac("sha256", serverSecret)
    .update(jsonStr)
    .digest();

  const token = Buffer.concat([
    Buffer.from(version),
    hash,
    Buffer.from(jsonStr),
  ]).toString("base64");

  return token;
}

export async function POST(req: Request) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { roomId } = await req.json();

    if (!roomId) {
      return NextResponse.json(
        { message: "RoomId missing" },
        { status: 400 }
      );
    }

    /* ---------- OWNERSHIP CHECK ----------
       A caller may join a video-KYC room only if they're an admin,
       or if it's their own active KYC room. */
    if (session.user.role !== "admin") {
      await connectDb();

      const vendor = await User.findById(session.user.id).select(
        "videoKycRoomId"
      );

      if (!vendor || vendor.videoKycRoomId !== roomId) {
        return NextResponse.json(
          { message: "Forbidden" },
          { status: 403 }
        );
      }
    }

    const appID = Number(process.env.ZEGO_APP_ID);
    const serverSecret = process.env.ZEGO_SERVER_SECRET!;

    const token = generateToken04(
      appID,
      session.user.id,
      serverSecret,
      3600
    );

    return NextResponse.json({
      token,
      appID,
    });
  } catch (error) {
    console.error("Zego token generation failed:", error);
    return NextResponse.json(
      { message: "Failed to generate token" },
      { status: 500 }
    );
  }
}