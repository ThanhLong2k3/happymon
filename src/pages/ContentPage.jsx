import { useParams, Link } from "react-router-dom";
import { Typography, Button, Spin, Tag } from "antd";
import { ArrowLeftOutlined, ClockCircleOutlined, EnvironmentOutlined } from "@ant-design/icons";
import {
  eventStatusLabels,
  formatEventDate,
  getEventStatus,
} from "../components/events/eventUtils.js";
import { toRichHtml } from "../utils/richContent.js";
import EventCard from "../components/cards/EventCard.jsx";

const { Title, Paragraph } = Typography;

export default function ContentPage({
  contentItems = [],
  posts = [],
  events = [],
  programs = [],
  loading,
  forcedSlug,
}) {
  const { slug: routeSlug } = useParams();
  const slug = routeSlug || forcedSlug;
  const hidePublishedDate = [
    "gioi-thieu-ve-mam-non-happy-montessori",
    "chuong-trinh-montessori",
    "thong-bao-tuyen-sinh",
  ].includes(slug);
  const contentSourceItem = contentItems.find((entry) => entry.slug === slug);
  const eventSourceItem = events.find((entry) => entry.slug === slug);
  const sourceItem = contentSourceItem || (eventSourceItem && {
    ...eventSourceItem,
    type: "event",
    date: eventSourceItem.eventDate,
    excerpt: eventSourceItem.summary,
    body: eventSourceItem.content,
  });
  const relatedData = sourceItem?.type === "post"
    ? posts.find((entry) => entry.slug === slug)
    : sourceItem?.type === "event"
      ? events.find((entry) => entry.slug === slug)
      : sourceItem?.type === "course"
        ? programs.find((entry) => entry.slug === slug)
        : null;
  const item = sourceItem
    ? {
        ...relatedData,
        ...sourceItem,
        title: sourceItem.type === "event" ? relatedData?.title || sourceItem.title : sourceItem.title,
        location: sourceItem.type === "event" ? relatedData?.location || sourceItem.location : sourceItem.location,
        eventDate: sourceItem.type === "event" ? relatedData?.eventDate || sourceItem.eventDate : sourceItem.eventDate,
        summary: sourceItem.type === "event" ? relatedData?.summary || sourceItem.summary : sourceItem.summary,
        featuredImage: sourceItem.type === "event"
          ? relatedData?.featuredImage || sourceItem.featuredImage
          : sourceItem.featuredImage || relatedData?.featuredImage,
        body:
          sourceItem.type === "event"
            ? relatedData?.content || sourceItem.body || relatedData?.body
            : sourceItem.body || relatedData?.body || relatedData?.content || relatedData?.description,
        date:
          sourceItem.date || relatedData?.date || relatedData?.publishedAt || relatedData?.eventDate,
      }
    : sourceItem;
  const postSource = posts.length > 0
    ? posts
    : contentItems.filter((entry) => entry.type === "post");
  const recentPosts = item?.type === "post"
    ? postSource
        .filter((entry) => entry.slug !== item.slug && (entry.isPublished === undefined || Number(entry.isPublished) === 1))
        .sort((a, b) => new Date(b.publishedAt || b.date || 0) - new Date(a.publishedAt || a.date || 0))
        .slice(0, 10)
    : [];
  const recentEvents = item?.type === "event"
    ? events
        .filter((event) => event.slug !== item.slug && (event.isPublished === undefined || Number(event.isPublished) === 1))
        .sort((a, b) => new Date(b.eventDate || b.date || 0) - new Date(a.eventDate || a.date || 0))
        .slice(0, 10)
    : [];

  if (loading)
    return (
      <div style={{ textAlign: "center", padding: "100px 0" }}>
        <Spin size="large" />
      </div>
    );
  if (!item) {
    return (
      <div
        className="site-section"
        style={{ textAlign: "center", padding: "100px 0" }}
      >
        <Title level={2}>Không tìm thấy nội dung</Title>
        <Paragraph>
          Nội dung này có thể đã được cập nhật đường dẫn mới.
        </Paragraph>
        <Link to="/">
          <Button type="primary">Về trang chủ</Button>
        </Link>
      </div>
    );
  }

  const richBody = toRichHtml(item.body || item.summary || "");

  return (
    <div className="site-section">
      <div className={`site-container content-page-layout${recentPosts.length || recentEvents.length ? " content-page-layout--with-sidebar" : ""}`}>
        <article className="content-page-article">
        {routeSlug && (
          <Link
            to={item.type === "event" ? "/hoat-dong" : "/bai-viet"}
            style={{
              display: "block",
              marginBottom: 20,
              color: "#880099",
              fontWeight: 600,
            }}
          >
            <ArrowLeftOutlined /> Quay lại danh sách
          </Link>
        )}
        {item.type !== "event" && (
          <span className="eyebrow-tag">Happy Montessori</span>
        )}
        <h1 className="section-title content-page-title">
          {item.title}
        </h1>
        {item.type === "event" && (
          <div className="event-detail-meta">
            <Tag color={{ upcoming: "blue", ongoing: "green", completed: "default", unknown: "default" }[getEventStatus(item.eventDate || item.date)]}>
              {eventStatusLabels[getEventStatus(item.eventDate || item.date)]}
            </Tag>
            <time dateTime={item.eventDate || item.date || undefined}>
              <ClockCircleOutlined /> {formatEventDate(item.eventDate || item.date)}
            </time>
            <span><EnvironmentOutlined /> {item.location || "Chưa cập nhật địa điểm"}</span>
          </div>
        )}
        {item.type !== "event" && item.type !== "course" && !hidePublishedDate && item.date && (
          <div style={{ color: "#8a968e", fontSize: 13, marginBottom: 24 }}>
            Ngày đăng: {item.date.slice(0, 10)}
          </div>
        )}

        {item.featuredImage && (
          <img
            src={item.featuredImage}
            alt={item.title}
            style={{
              width: "100%",
              maxHeight: 460,
              objectFit: "cover",
              borderRadius: 16,
              marginBottom: 32,
            }}
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        )}

        <div className="rich-content" dangerouslySetInnerHTML={{ __html: richBody }} />

        <div
          style={{
            background: "#faf3fb",
            border: "1px solid #ead8ee",
            borderRadius: 16,
            padding: "28px 32px",
            marginTop: 48,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <div>
            <strong
              style={{ display: "block", color: "#4d0057", fontSize: 16 }}
            >
              Ba mẹ đang tìm trường cho bé?
            </strong>
            <span style={{ fontSize: 13, color: "#6a7b6f" }}>
              Đăng ký nhập học trực tuyến, nhà trường sẽ hướng dẫn các bước
              hoàn thiện hồ sơ.
            </span>
          </div>
          <Link to="/lien-he">
            <Button type="primary" shape="round">
              Đăng ký nhập học ↗
            </Button>
          </Link>
        </div>
        </article>
        {(recentPosts.length > 0 || recentEvents.length > 0) && (
          <aside className="content-page-sidebar">
            {recentPosts.length > 0 && (
              <section className="recent-posts-sidebar" aria-label="Tin tức gần đây">
                <Title level={3}>Tin tức gần đây</Title>
                <ol>
                  {recentPosts.map((post) => (
                    <li key={post.slug}>
                      <Link to={`/bai-viet/${post.slug}`}>
                        <img
                          src={post.featuredImage || "/media/placeholder.svg"}
                          alt=""
                          loading="lazy"
                        />
                        <span className="recent-posts-sidebar__title">{post.title}</span>
                        {(post.date || post.publishedAt) && (
                          <time dateTime={post.date || post.publishedAt}>
                            {new Date((post.date || post.publishedAt).replace(" ", "T")).toLocaleDateString("vi-VN")}
                          </time>
                        )}
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {recentEvents.length > 0 && (
              <section className="recent-events-sidebar" aria-label="Sự kiện gần đây">
                <Title level={3}>Sự kiện gần đây</Title>
                <div className="recent-events-sidebar__list">
                  {recentEvents.map((event) => (
                    <EventCard key={event.slug} event={event} showDescription={false} />
                  ))}
                </div>
              </section>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
