import { useEffect, useRef, useState } from "react";
import { LeftOutlined, RightOutlined } from "@ant-design/icons";

const ARROW_SIZE = 40;
const ARROW_GAP = 12; // khoảng cách giữa mũi tên và card
const SIDE_GUTTER = ARROW_SIZE + ARROW_GAP; // 52px: mũi tên nằm hẳn ngoài card

const styles = {
  carousel: {
    position: "relative",
    padding: `0 ${SIDE_GUTTER}px`,
  },
  track: {
    display: "flex",
    gap: 24,
    overflowX: "auto",
    scrollSnapType: "x mandatory",
    scrollPaddingInline: 0,
    scrollbarWidth: "none", // ẩn thanh cuộn (Firefox)
    msOverflowStyle: "none", // ẩn thanh cuộn (IE/Edge cũ)
    padding: "16px 0",
  },
  item: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: "calc((100% - 48px) / 3)", // 3 card / hàng, 2 khoảng gap 24px
    scrollSnapAlign: "start",
    minWidth: 0,
  },
  arrow: {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    zIndex: 2,
    width: ARROW_SIZE,
    height: ARROW_SIZE,
    borderRadius: "50%",
    border: "1px solid #eadff0",
    background: "#fff",
    color: "#800080",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
    padding: 0,
  },
  previous: { left: 0 },
  next: { right: 0 },
};

function getScrollStep(track) {
  const firstCard = track.firstElementChild;
  const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 0;
  return firstCard
    ? firstCard.getBoundingClientRect().width + gap
    : track.clientWidth * 0.8;
}

export default function HomeCardCarousel({
  items,
  className,
  label,
  renderCard,
}) {
  const trackRef = useRef(null);
  const pausedRef = useRef(false);
  const [isMobile, setIsMobile] = useState(false);

  // Mobile: ẩn mũi tên, bỏ padding hai bên, hiện 1 card / hàng
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const intervalId = window.setInterval(() => {
      const track = trackRef.current;
      if (!track || pausedRef.current) return;

      const maxScroll = track.scrollWidth - track.clientWidth;
      if (maxScroll <= 0) return;

      const nextScroll =
        track.scrollLeft >= maxScroll - 2
          ? 0
          : Math.min(maxScroll, track.scrollLeft + getScrollStep(track));
      track.scrollTo({ left: nextScroll, behavior: "smooth" });
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, []);

  const scroll = (direction) => {
    const track = trackRef.current;
    if (!track) return;

    const maxScroll = track.scrollWidth - track.clientWidth;
    const nextScroll = Math.max(
      0,
      Math.min(maxScroll, track.scrollLeft + direction * getScrollStep(track)),
    );
    track.scrollTo({ left: nextScroll, behavior: "smooth" });
  };

  return (
    <div
      style={{
        ...styles.carousel,
        padding: isMobile ? 0 : styles.carousel.padding,
      }}
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
      onFocus={() => {
        pausedRef.current = true;
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          pausedRef.current = false;
        }
      }}
      onTouchStart={() => {
        pausedRef.current = true;
      }}
      onTouchEnd={() => {
        pausedRef.current = false;
      }}
    >
      {items.length > 1 && !isMobile && (
        <>
          <button
            type="button"
            style={{ ...styles.arrow, ...styles.previous }}
            aria-label={`Cuộn ${label} sang trái`}
            onClick={() => scroll(-1)}
          >
            <LeftOutlined />
          </button>
          <button
            type="button"
            style={{ ...styles.arrow, ...styles.next }}
            aria-label={`Cuộn ${label} sang phải`}
            onClick={() => scroll(1)}
          >
            <RightOutlined />
          </button>
        </>
      )}
      <div
        ref={trackRef}
        className={className}
        style={styles.track}
        role="region"
        aria-label={label}
        tabIndex={0}
      >
        {items.map((item) => (
          <div
            key={item.id}
            style={{
              ...styles.item,
              flexBasis: isMobile ? "100%" : styles.item.flexBasis,
            }}
          >
            {renderCard(item)}
          </div>
        ))}
      </div>
    </div>
  );
}