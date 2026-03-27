import { useEffect, useMemo, useState } from 'react';

function canScroll(container) {
    if (!container) return false;
    return container.scrollHeight > container.clientHeight + 8;
}

export default function ScrollJumpButtons({ containerRef, className = '' }) {
    const [scrollTop, setScrollTop] = useState(0);

    const capabilities = useMemo(() => {
        const container = containerRef?.current;
        if (!container || !canScroll(container)) {
            return { canUp: false, canDown: false };
        }
        const atTop = scrollTop < 8;
        const atBottom = container.scrollHeight - (container.clientHeight + scrollTop) < 8;
        return {
            canUp: !atTop,
            canDown: !atBottom,
        };
    }, [containerRef, scrollTop]);

    useEffect(() => {
        const container = containerRef?.current;
        if (!container) return undefined;

        const onScroll = () => setScrollTop(container.scrollTop);
        container.addEventListener('scroll', onScroll, { passive: true });
        onScroll();

        return () => {
            container.removeEventListener('scroll', onScroll);
        };
    }, [containerRef]);

    const scrollToTop = () => {
        const container = containerRef?.current;
        if (!container) return;
        container.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const scrollToBottom = () => {
        const container = containerRef?.current;
        if (!container) return;
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    };

    return (
        <div className={`scroll-jump-dock ${className}`}>
            <button
                type="button"
                className="scroll-jump-button"
                onClick={scrollToTop}
                disabled={!capabilities.canUp}
                title="Scroll to top"
                aria-label="Scroll to top"
            >
                Up
            </button>
            <button
                type="button"
                className="scroll-jump-button"
                onClick={scrollToBottom}
                disabled={!capabilities.canDown}
                title="Scroll to bottom"
                aria-label="Scroll to bottom"
            >
                Down
            </button>
        </div>
    );
}
