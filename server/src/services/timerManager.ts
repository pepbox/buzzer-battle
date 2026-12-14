import { Types } from 'mongoose';

/**
 * Timer Manager for handling game state transitions
 * Manages server-side timeouts for buzzer rounds and answering phases
 */
class TimerManager {
    private timers: Map<string, NodeJS.Timeout> = new Map();

    /**
     * Schedule a generic one-shot timer under `timerKey` (replacing any timer with that key).
     * Include the sessionId in the key so cancelSessionTimers() also cancels it.
     * @param timerKey - Unique key (must contain the sessionId)
     * @param delayMs - Delay in milliseconds
     * @param callback - Function to call when timer expires
     * @returns Timer key for cancellation
     */
    schedule(
        timerKey: string,
        delayMs: number,
        callback: () => Promise<void> | void
    ): string {
        this.cancelTimer(timerKey);

        const timer = setTimeout(async () => {
            try {
                await callback();
            } catch (error) {
                console.error(`Error in timer callback (${timerKey}):`, error);
            } finally {
                // Only untrack if it wasn't replaced by a newer timer with the same key.
                if (this.timers.get(timerKey) === timer) {
                    this.timers.delete(timerKey);
                }
            }
        }, Math.max(0, delayMs));

        this.timers.set(timerKey, timer);
        return timerKey;
    }

    /**
     * Cancel a specific timer
     * @param timerKey - The key of the timer to cancel
     */
    cancelTimer(timerKey: string): void {
        const timer = this.timers.get(timerKey);
        if (timer) {
            clearTimeout(timer);
            this.timers.delete(timerKey);
            console.log(`❌ Timer cancelled: ${timerKey}`);
        }
    }

    /**
     * Cancel all timers for a session
     * @param sessionId - Session ID
     */
    cancelSessionTimers(sessionId: Types.ObjectId | string): void {
        const sessionIdStr = sessionId.toString();
        const keysToDelete: string[] = [];

        this.timers.forEach((timer, key) => {
            if (key.includes(sessionIdStr)) {
                clearTimeout(timer);
                keysToDelete.push(key);
            }
        });

        keysToDelete.forEach(key => this.timers.delete(key));
        
        if (keysToDelete.length > 0) {
            console.log(`❌ Cancelled ${keysToDelete.length} timers for session ${sessionId}`);
        }
    }

    /**
     * Cancel all active timers
     */
    cancelAllTimers(): void {
        this.timers.forEach((timer, key) => {
            clearTimeout(timer);
        });
        this.timers.clear();
        console.log('❌ All timers cancelled');
    }

    /**
     * Get active timer count
     */
    getActiveTimerCount(): number {
        return this.timers.size;
    }

    /**
     * Check if a timer exists
     */
    hasTimer(timerKey: string): boolean {
        return this.timers.has(timerKey);
    }
}

// Export singleton instance
export const timerManager = new TimerManager();
