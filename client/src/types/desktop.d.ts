export interface ResHubDesktopBridge {
  isElectron: boolean;
  platform: string;
  openDataFolder: () => Promise<string>;
  onMenuAction: (callback: (action: string) => void) => () => void;
}

declare global {
  interface Window {
    reshubDesktop?: ResHubDesktopBridge;
  }
}
