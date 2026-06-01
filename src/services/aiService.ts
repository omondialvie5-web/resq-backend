import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || 'EMPTY',
});

// Professional fallback instructions if AI is unavailable
const MOCK_ADVICE: Record<string, string> = {
    "fire": "🔥 FIRE ALERT: Evacuate immediately. Stay low to the floor to avoid smoke. Do not use elevators. Call the fire department.",
    "medical": "🚑 MEDICAL ALERT: Stay calm. Check if the person is breathing. Do not move them unless they are in danger. Keep the line open for responders.",
    "security": "👮 SECURITY ALERT: Move to a secure location. Lock the doors. Avoid noise. Stay hidden until responders arrive.",
    "default": "🚨 PLEASE STAY CALM: Responders have been notified and are on their way. Keep your phone nearby and follow basic safety protocols."
};

export const getEmergencyInstructions = async (description: string) => {
    try {
        const response = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: [
                { 
                    role: "system", 
                    content: "You are an emergency first-response AI. Provide brief, clear, life-saving instructions. Max 3 sentences." 
                },
                { 
                    role: "user", 
                    content: `Emergency: ${description}` 
                }
            ],
        });

        return response.choices[0].message.content;
    } catch (error) {
        console.log("ℹ️ AI Quota exceeded or key missing. Switching to Professional Mock AI...");
        
        // Simple logic to pick the best mock advice
        const desc = description.toLowerCase();
        if (desc.includes("fire")) return MOCK_ADVICE.fire;
        if (desc.includes("medical") || desc.includes("heart") || desc.includes("hurt")) return MOCK_ADVICE.medical;
        if (desc.includes("security") || desc.includes("robbery") || desc.includes("fight")) return MOCK_ADVICE.security;
        
        return MOCK_ADVICE.default;
    }
};
