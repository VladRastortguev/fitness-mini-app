export {};

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData: string;
        version: string;
        platform: string;

        ready(): void;
        expand(): void;
        close(): void;
      };
    };
  }
}