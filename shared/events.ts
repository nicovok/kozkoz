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

// Emits the feedId after a successful vehicle positions write
export const rtPositionsBus = createBus<string>();
