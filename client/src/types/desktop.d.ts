export interface ResHubDesktopBridge {
  isElectron: boolean;
  platform: string;
  pickFolder: () => Promise<string | null>;
  openDataFolder: (targetPath?: string) => Promise<string>;
  onMenuAction: (callback: (action: string) => void) => () => void;
}

declare global {
  interface Window {
    reshubDesktop?: ResHubDesktopBridge;
  }
}
