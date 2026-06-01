import twilio from 'twilio';
import dotenv from 'dotenv';

dotenv.config();

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhone = process.env.TWILIO_PHONE_NUMBER;

let client: any = null;

// Only initialize Twilio if the SID starts with 'AC' to prevent server crash
if (accountSid && accountSid.startsWith('AC') && authToken) {
    try {
        client = twilio(accountSid, authToken);
        console.log("✅ Twilio Notification System initialized.");
    } catch (e) {
        console.error("❌ Twilio Init Error: Invalid Credentials.");
    }
} else {
    console.warn("⚠️ Twilio NOT initialized. SMS/Calls will be skipped. (Check your .env file for AC... SID)");
}

export const sendEmergencyAlert = async (phone: string, message: string) => {
    if (!client) {
        console.log("⏭️ Skipping SMS: Twilio not configured.");
        return;
    }
    try {
        await client.messages.create({
            body: message,
            from: twilioPhone,
            to: phone
        });
        await client.messages.create({
            body: message,
            from: `whatsapp:${twilioPhone}`,
            to: `whatsapp:${phone}`
        });
        console.log(`✅ Fail-safe alerts sent to ${phone}`);
    } catch (error) {
        console.error("❌ Notification Error:", error);
    }
};

export const makeEmergencyCall = async (phone: string, message: string) => {
    if (!client) {
        console.log("⏭️ Skipping Call: Twilio not configured.");
        return;
    }
    try {
        await client.calls.create({
            twiml: `<Response><Say>${message}</Say></Response>`,
            to: phone,
            from: twilioPhone
        });
        console.log(`📞 Emergency call initiated to ${phone}`);
    } catch (error) {
        console.error("❌ Call Error:", error);
    }
};
