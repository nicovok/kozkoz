type Listener<T> = (data: T) => void;
type Unsubscribe = () => void;

function createBus<T>() {
    const listeners = new Set<Listener<T>>();
    return {
        emit: (data: T): void => {
            listeners.forEach((l) => l(data));
        },
        on: (fn: Listener<T>): Unsubscribe => {
            listeners.add(fn);
            return () => listeners.delete(fn);
        },
    };
}

// Emits after all RT feeds have written vehicle positions in a poll cycle
export const rtPositionsBus = createBus<void>();
