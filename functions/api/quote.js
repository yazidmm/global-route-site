
const allowedServices = [
  "Air Freight",
  "Sea Freight",
  "Land Transportation",
  "Customs Clearance Brokerage",
  "Packing & Removals",
  "Warehousing & Distribution"
];

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function clean(value, maxLength = 200) {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength)
    : "";
}

export async function onRequestPost({ request, env }) {

  try {

    if (!env.RESEND_API_KEY) {
      return jsonResponse({
        success: false,
        error: "Email service is not configured."
      }, 500);
    }

    const contentType = request.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
      return jsonResponse({
        success: false,
        error: "Invalid request format."
      }, 415);
    }

    const rawBody = await request.text();

    if (rawBody.length > 12000) {
      return jsonResponse({
        success: false,
        error: "The request is too large."
      }, 413);
    }

    const data = JSON.parse(rawBody);

  
// Basic spam protection - diagnostic
if (clean(data.website, 200)) {
  console.warn("Quote request blocked: honeypot field was populated");

  return jsonResponse({
    success: false,
    error: "Spam protection was triggered. Please refresh the page and try again."
  }, 400);
}


    const fullName = clean(data.fullName, 120);
    const phone = clean(data.phone, 40);
    const serviceType = clean(data.serviceType, 80);
    const origin = clean(data.origin, 120);
    const destination = clean(data.destination, 120);
    const message = clean(data.message, 3000);

    if (
      !fullName ||
      !phone ||
      !serviceType ||
      !origin ||
      !destination
    ) {
      return jsonResponse({
        success: false,
        error: "Please complete all required fields."
      }, 400);
    }

    if (!/^[+()\d\s.-]{6,40}$/.test(phone)) {
      return jsonResponse({
        success: false,
        error: "Please enter a valid phone number."
      }, 400);
    }

    if (!allowedServices.includes(serviceType)) {
      return jsonResponse({
        success: false,
        error: "Please select a valid service."
      }, 400);
    }

    const emailText = `
NEW QUOTATION REQUEST
=====================

Customer Information

Full Name: ${fullName}
Phone Number: ${phone}

Shipment Information

Service Required: ${serviceType}
Origin: ${origin}
Destination: ${destination}

Additional Message:

${message || "No additional message"}

=====================
Global Route Logistics Website
    `;

    const resendResponse = await fetch(
      "https://api.resend.com/emails",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: "Global Route Website <website@notify.globalroute.jo>",
          to: ["info@globalroute.jo"],
          subject: `New Quote Request - ${serviceType}`,
          text: emailText
        })
      }
    );

    if (!resendResponse.ok) {
      const errorDetails = await resendResponse.text();
      console.error("Resend API error:", errorDetails);

      return jsonResponse({
        success: false,
        error: "We could not send your request. Please try again."
      }, 502);
    }

    return jsonResponse({
      success: true,
      message: "Your quotation request was sent successfully."
    });

  } catch (error) {

    console.error("Quote submission error:", error);

    return jsonResponse({
      success: false,
      error: "An unexpected error occurred. Please try again."
    }, 500);

  }

}
