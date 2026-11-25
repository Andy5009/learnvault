
/**
 * Tests communication between Next.js and Flask.
 * Flask then checks its connection to the LearnVault database.
 */

import { NextResponse } from "next/server";

export async function GET() {
  try {
    // Send a request from Next.js to the Flask backend.
    const response = await fetch(
      "http://127.0.0.1:5000/api/db-test",
      { cache: "no-store" }
    );

    // Read the response returned by Flask.
    const data = await response.json();

    // Return Flask's result to the frontend.
    return NextResponse.json(data, {
      status: response.status,
    });
  } catch (error) {
    // Handle cases where Flask cannot be reached.
    return NextResponse.json(
      {
        status: "error",
        message: "Could not connect to the Flask backend.",
      },
      { status: 500 }
    );
  }
}
