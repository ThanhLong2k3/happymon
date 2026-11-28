import { Suspense, lazy, useEffect, useState } from "react";
import { Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { ConfigProvider, Spin } from "antd";
import viVN from "antd/locale/vi_VN";
import { antdThemeConfig } from "./theme.js";

// Layout & Global Components
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import FloatingCallButton from "./components/FloatingCallButton.jsx";

// Pages
import HomePage from "./features/home/HomePage.jsx";

const TeachersPage = lazy(() => import("./pages/TeachersPage.jsx"));
const TestimonialsPage = lazy(() => import("./pages/TestimonialsPage.jsx"));
const ListingPage = lazy(() => import("./pages/ListingPage.jsx"));
const ContentPage = lazy(() => import("./pages/ContentPage.jsx"));
const ProgramPage = lazy(() => import("./pages/ProgramPage.jsx"));
const ContactPage = lazy(() => import("./pages/ContactPage.jsx"));
const StorePage = lazy(() => import("./pages/StorePage.jsx"));
const AdminDashboard = lazy(() => import("./AdminDashboard.jsx"));
const ContactUsPage = lazy(() => import("./pages/ContactUsPage.jsx"));

function useAppData() {
  const [data, setData] = useState({
    teachers: [],
    programs: [],
    testimonials: [],
    events: [],
    posts: [],
    homepageEvents: [],
    homepagePosts: [],
    contentItems: [],
    loading: true,
  });

  useEffect(() => {
    let active = true;
    fetch("/api/initial-data", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload) return;
        setData({
          teachers: payload.teachers || [],
          programs: payload.programs || [],
          testimonials: payload.testimonials || [],
          events: payload.events || [],
          posts: payload.posts || [],
          homepageEvents: payload.homepageEvents || [],
          homepagePosts: payload.homepagePosts || [],
          contentItems: payload.contentItems || [],
          loading: false,
        });
      })
      .catch((err) => {
        console.error("Load app data error:", err);
        if (active) setData((prev) => ({ ...prev, loading: false }));
      });

    return () => {
      active = false;
    };
  }, []);

  return data;
}

export default function App() {
  const appData = useAppData();
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/admin");

  useEffect(() => {
    if (isAdmin) {
      document.title = "Cổng Quản Trị — Happy Montessori";
    } else {
      document.title =
        "Trường Mầm non Happy Montessori — Hạnh phúc · Trí tuệ · Nhân ái";
    }
  }, [isAdmin]);

  return (
    <ConfigProvider theme={antdThemeConfig} locale={viVN}>
      {isAdmin ? (
        <Suspense
          fallback={
            <div style={{ display: "grid", minHeight: "100vh", placeItems: "center" }}>
              <Spin size="large" />
            </div>
          }
        >
          <Routes>
            <Route path="/admin/*" element={<AdminDashboard />} />
          </Routes>
        </Suspense>
      ) : (
        <div className="site-wrapper">
          <Header />
          <main>
            <Suspense
              fallback={
                <div style={{ textAlign: "center", padding: "100px 0" }}>
                  <Spin size="large" />
                </div>
              }
            >
              <Routes>
              <Route
                path="/"
                element={
                  <HomePage
                    {...appData}
                    posts={appData.homepagePosts}
                    events={appData.homepageEvents}
                  />
                }
              />
              <Route
                path="/doi-ngu"
                element={
                  <TeachersPage
                    teachers={appData.teachers}
                    loading={appData.loading}
                  />
                }
              />
              <Route
                path="/doi-ngu-giao-vien"
                element={
                  <TeachersPage
                    teachers={appData.teachers}
                    loading={appData.loading}
                  />
                }
              />
              <Route
                path="/cam-nhan"
                element={
                  <TestimonialsPage
                    testimonials={appData.testimonials}
                    loading={appData.loading}
                  />
                }
              />
              <Route
                path="/chuong-trinh"
                element={
                  <ProgramPage
                    contentItems={appData.contentItems}
                    programs={appData.programs}
                    loading={appData.loading}
                  />
                }
              />
              <Route
                path="/chuong-trinh-hoc"
                element={
                  <ProgramPage
                    contentItems={appData.contentItems}
                    programs={appData.programs}
                    loading={appData.loading}
                  />
                }
              />
              <Route
                path="/hoat-dong"
                element={
                  <ListingPage
                    items={appData.events
                      .filter((event) => Number(event.isPublished) === 1)
                      .map((event) => ({
                        ...event,
                        type: "event",
                        date: event.eventDate,
                        body: event.content,
                        excerpt: event.summary,
                      }))}
                    loading={appData.loading}
                    types={["event"]}
                    title="Sự kiện tại Happy Montessori"
                    description="Cập nhật thời gian, địa điểm và thông tin mới nhất về các sự kiện của trường."
                  />
                }
              />
              <Route
                path="/bai-viet"
                element={
                  <ListingPage
                    items={appData.posts
                      .filter((post) => Number(post.isPublished) === 1)
                      .map((post) => ({
                      ...post,
                      type: "post",
                      date: post.publishedAt,
                    }))}
                    loading={appData.loading}
                    types={["post"]}
                    title="Góc chia sẻ & Tin tức"
                    description="Những bài viết chia sẻ kiến thức nuôi dạy con, phương pháp giáo dục sớm và thông tin sự kiện."
                    badgeLabel="Góc chia sẻ"
                  />
                }
              />
              <Route
                path="/gioi-thieu"
                element={
                  <ContentPage
                    contentItems={appData.contentItems}
                    events={appData.events}
                    programs={appData.programs}
                    loading={appData.loading}
                    forcedSlug="gioi-thieu-ve-mam-non-happy-montessori"
                  />
                }
              />
              <Route
                path="/tuyen-sinh"
                element={
                  <ContentPage
                    contentItems={appData.contentItems}
                    events={appData.events}
                    programs={appData.programs}
                    loading={appData.loading}
                    forcedSlug="thong-bao-tuyen-sinh"
                  />
                }
              />
              <Route path="/lien-he" element={<ContactPage />} />
              <Route path="/lien-lac" element={<ContactUsPage />} />
              <Route path="/cua-hang" element={<StorePage />} />
              <Route
                path="/bai-viet/:slug"
                element={
                  <ContentPage
                    contentItems={appData.contentItems}
                    posts={appData.posts}
                    events={appData.events}
                    programs={appData.programs}
                    loading={appData.loading}
                  />
                }
              />
              <Route
                path="/hoat-dong/:slug"
                element={
                  <ContentPage
                    contentItems={appData.contentItems}
                    posts={appData.posts}
                    events={appData.events}
                    programs={appData.programs}
                    loading={appData.loading}
                  />
                }
              />
              <Route
                path="/:slug"
                element={
                  <ContentPage
                    contentItems={appData.contentItems}
                    posts={appData.posts}
                    events={appData.events}
                    programs={appData.programs}
                    loading={appData.loading}
                  />
                }
              />
              </Routes>
            </Suspense>
          </main>
          <Footer />
          <FloatingCallButton />
        </div>
      )}
    </ConfigProvider>
  );
}
