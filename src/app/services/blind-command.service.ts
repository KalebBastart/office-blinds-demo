import { Injectable, signal } from '@angular/core';

export interface BlindCommand {
  type: 'SET_POSITION' | 'OPEN' | 'CLOSE' | 'PRESET' | 'STOP';
  position: number;
  blindIds: number[];
  preset?: number;
}

export interface BlindStatusMessage {
  type: 'STATUS';
  positions: number[];
}

type BlindMessage = BlindCommand | BlindStatusMessage;

@Injectable({
  providedIn: 'root'
})
export class BlindCommandService {
  private socket?: WebSocket;
  private reconnectTimer?: number;
  private shouldReconnect = true;

  readonly connected = signal(false);

  /**
   * Target percentage for each blind.
   * 0 = closed, 100 = open.
   */
  readonly targetPositions = signal<number[]>([
    100, 100, 100, 100, 100, 100
  ]);

  /**
   * Blinds currently frozen by a STOP command.
   */
  readonly stoppedBlindIds = signal<number[]>([]);

  connect(): void {
    this.shouldReconnect = true;

    if (
      this.socket?.readyState === WebSocket.OPEN ||
      this.socket?.readyState === WebSocket.CONNECTING
    ) {
      return;
    }

    this.socket = new WebSocket('ws://localhost:8080/ws');

    this.socket.addEventListener('open', () => {
      this.connected.set(true);
      console.log('Office scene connected to Go API');
    });

    this.socket.addEventListener('message', event => {
      this.handleMessage(event.data);
    });

    this.socket.addEventListener('close', () => {
      this.connected.set(false);

      if (this.shouldReconnect) {
        this.scheduleReconnect();
      }
    });

    this.socket.addEventListener('error', error => {
      console.error('Office scene WebSocket error', error);
    });
  }

  sendStatus(positions: number[]): void {
    if (this.socket?.readyState !== WebSocket.OPEN) {
      return;
    }

    const message: BlindStatusMessage = {
      type: 'STATUS',
      positions
    };

    this.socket.send(JSON.stringify(message));
  }

  isBlindStopped(blindId: number): boolean {
    return this.stoppedBlindIds().includes(blindId);
  }

  disconnect(): void {
    this.shouldReconnect = false;

    if (this.reconnectTimer !== undefined) {
      window.clearTimeout(this.reconnectTimer);
    }

    this.socket?.close();
  }

  private handleMessage(rawMessage: string): void {
    try {
      const message = JSON.parse(rawMessage) as BlindMessage;

      if (message.type === 'STATUS') {
        return;
      }

      if (message.type === 'STOP') {
        this.stopBlinds(message.blindIds);
        return;
      }

      this.resumeBlinds(message.blindIds);

      const nextTargets = [...this.targetPositions()];

      for (const blindId of message.blindIds) {
        const index = blindId - 1;

        if (index >= 0 && index < nextTargets.length) {
          nextTargets[index] = message.position;
        }
      }

      this.targetPositions.set(nextTargets);
    } catch (error) {
      console.error('Invalid WebSocket message', error);
    }
  }

  private stopBlinds(blindIds: number[]): void {
    const stopped = new Set(this.stoppedBlindIds());

    for (const blindId of blindIds) {
      stopped.add(blindId);
    }

    this.stoppedBlindIds.set(
      [...stopped].sort((a, b) => a - b)
    );
  }

  private resumeBlinds(blindIds: number[]): void {
    const resumed = new Set(blindIds);

    this.stoppedBlindIds.set(
      this.stoppedBlindIds().filter(id => !resumed.has(id))
    );
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== undefined) {
      window.clearTimeout(this.reconnectTimer);
    }

    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, 2000);
  }
}
