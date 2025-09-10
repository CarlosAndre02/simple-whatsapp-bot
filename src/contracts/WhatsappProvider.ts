export type WhatsappProvider = {
  sendMessage: (payload: { message: string; reply_to: string }) => any;
};
