import { auth } from "@/auth"
import connectDb from "@/lib/db"
import Booking from "@/models/booking.model"
import crypto from "crypto"



export async function POST(req: Request) {

  try {

    const session = await auth()

    if (!session?.user) {
      return Response.json(
        { success:false, message:"Unauthorized" },
        { status:401 }
      )
    }

    await connectDb()

    const {
      bookingId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = await req.json()

    const body = razorpay_order_id + "|" + razorpay_payment_id

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
      .update(body)
      .digest("hex")

    if (expectedSignature !== razorpay_signature) {
      return Response.json(
        { success:false, message:"Invalid signature" },
        { status:400 }
      )
    }

    const booking = await Booking.findById(bookingId)

    if (!booking) {
      return Response.json(
        { success:false, message:"Booking not found" },
        { status:404 }
      )
    }

    if (booking.user.toString() !== session.user.id) {
      return Response.json(
        { success:false, message:"Forbidden" },
        { status:403 }
      )
    }

    /* Idempotency: already verified, don't re-run the split or re-save */
    if (booking.paymentStatus === "paid") {
      return Response.json({
        success:true,
        adminCommission: booking.adminCommission,
        partnerAmount: booking.partnerAmount
      })
    }

    /* SPLIT CALCULATION */

    const adminCommission = booking.fare * 0.10
    const partnerAmount = booking.fare - adminCommission

    booking.paymentStatus = "paid"
    booking.status = "confirmed"

    booking.adminCommission = adminCommission
    booking.partnerAmount = partnerAmount

    await booking.save()

    return Response.json({
      success:true,
      adminCommission,
      partnerAmount
    })

  } catch (error) {

    console.error("Payment verify failed:", error);

    return Response.json(
      { success:false, message:"Payment verification failed" },
      { status:500 }
    )

  }
}