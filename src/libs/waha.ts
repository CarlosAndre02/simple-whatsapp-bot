import { WhatsappProvider } from "../contracts/WhatsappProvider";

type SendMessagePayload = {
  message: string;
  reply_to: string;
};

export class Waha implements WhatsappProvider {
  constructor() {}

  public async sendMessage(payload: SendMessagePayload): Promise<{
    success: boolean;
    error: string | null;
    message: string | unknown | null;
  }> {
    try {
      const response = await fetch(
        `${process.env.WAHA_BASE_URL}/api/sendText`,
        {
          method: "POST",
          body: JSON.stringify({
            chatId: `${process.env.PHONE_NUMBER}@c.us`,
            text: payload.message,
            reply_to: payload.reply_to,
            session: "default",
          }),
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "x-api-key": process.env.WAHA_MY_API_KEY!,
          },
        }
      );
      if (!response.ok)
        return {
          success: false,
          error: "Server couldn't send message",
          message: null,
        };
      return {
        success: true,
        error: null,
        message: await response.json(),
      };
    } catch (e) {
      return {
        success: false,
        error: "Server couldn't send message. " + e,
        message: null,
      };
    }
  }
}
