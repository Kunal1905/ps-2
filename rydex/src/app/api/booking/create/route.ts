import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { auth } from "@/auth";
import axios from "axios";

function getDistanceKm(
  [lng1, lat1]: [number, number],
  [lng2, lat2]: [number, number]
) {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function POST(req: Request) {
  await connectDb();

  const session = await auth();
  if (!session?.user?.id)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  const {
    driverId,
    vehicleId,
    pickupAddress,
    dropAddress,
    pickupLocation,
    dropLocation,
    mobileNumber, // This is user's mobile number from frontend
  } = body;

  if (
    !driverId ||
    !vehicleId ||
    !pickupLocation?.coordinates ||
    !dropLocation?.coordinates
  ) {
    return NextResponse.json(
      { message: "Missing required fields" },
      { status: 400 }
    );
  }

  // Get driver's mobile number from database
  const driver = await User.findById(driverId).select("mobileNumber");

  if (!driver) {
    return NextResponse.json(
      { message: "Driver not found" },
      { status: 404 }
    );
  }

  // Fare is always computed server-side from the vehicle's own pricing —
  // never trust a client-supplied fare.
  const vehicle = await Vehicle.findById(vehicleId).select(
    "baseFare pricePerKm"
  );

  if (!vehicle) {
    return NextResponse.json(
      { message: "Vehicle not found" },
      { status: 404 }
    );
  }

  const distanceKm = getDistanceKm(
    pickupLocation.coordinates,
    dropLocation.coordinates
  );

  const fare = (vehicle.baseFare ?? 0) + (vehicle.pricePerKm ?? 0) * distanceKm;

  // Prevent duplicate active booking
  const existing = await Booking.findOne({
    user: session.user.id,
    status: {
      $in: ["requested", "awaiting_payment", "confirmed", "started"],
    },
  });

  if (existing) {
    return NextResponse.json({ success: true, booking: existing });
  }

  const booking = await Booking.create({
    user: session.user.id,
    driver: driverId,
    vehicle: vehicleId,
    pickupAddress,
    dropAddress,
    pickupLocation,
    dropLocation,
    fare,
    userMobileNumber: mobileNumber, // Mobile number from frontend (user's)
    driverMobileNumber: driver.mobileNumber, // Mobile number from database (driver's)
    status: "requested",
  });

  await axios.post(
    `${process.env.NEXT_PUBLIC_SOCKET_SERVER}/emit`,
    {
      userId: driverId,
      event: "new-booking",
      data: booking,
    }
  );

  return NextResponse.json({ success: true, booking });
}