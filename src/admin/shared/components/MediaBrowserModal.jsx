import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Empty,
  Image,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import {
  CheckOutlined,
  DeleteOutlined,
  EyeOutlined,
  FolderOpenOutlined,
  ReloadOutlined,
  UploadOutlined,
} from "@ant-design/icons";

const { Text } = Typography;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function MediaBrowserModal({
  open,
  onClose,
  onSelect,
  token,
  apiFetch,
  selectedUrl = "",
  title = "Thư viện ảnh",
}) {
  const [items, setItems] = useState([]);
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingUrl, setDeletingUrl] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [folderFilter, setFolderFilter] = useState("all");
  const [previewUrl, setPreviewUrl] = useState("");

  const loadMedia = useCallback(async () => {
    if (!token || !apiFetch) return;
    setLoading(true);
    try {
      const response = await apiFetch("/api/admin/media", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Không tải được danh sách ảnh.");
      }
      setItems(Array.isArray(result.items) ? result.items : []);
      setFolders(Array.isArray(result.folders) ? result.folders : []);
    } catch (error) {
      if (!error.sessionExpired) {
        message.error(error.message || "Không tải được thư viện ảnh.");
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, token]);

  useEffect(() => {
    if (open) {
      loadMedia();
    }
  }, [open, loadMedia]);

  async function handleUpload({ file, onSuccess, onError }) {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      message.error("Chỉ hỗ trợ ảnh JPG, PNG, WebP hoặc GIF.");
      onError(new Error("Unsupported type"));
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      message.error("Ảnh không được vượt quá 5 MB.");
      onError(new Error("File too large"));
      return;
    }

    setUploading(true);
    try {
      const response = await apiFetch("/api/admin/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": file.type,
        },
        body: file,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Tải ảnh lên thất bại.");
      }
      onSuccess(result);
      message.success("Đã tải ảnh mới lên thư viện.");
      await loadMedia();
    } catch (error) {
      onError(error);
      if (!error.sessionExpired) {
        message.error(error.message || "Tải ảnh lên thất bại.");
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(item) {
    setDeletingUrl(item.url);
    try {
      const response = await apiFetch("/api/admin/media", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: item.url }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Xóa ảnh thất bại.");
      }
      setItems((prev) => prev.filter((entry) => entry.url !== item.url));
      message.success(`Đã xóa ảnh ${item.name}`);
    } catch (error) {
      if (!error.sessionExpired) {
        message.error(error.message || "Xóa ảnh thất bại.");
      }
    } finally {
      setDeletingUrl(null);
    }
  }

  const filteredItems = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    return items.filter((item) => {
      if (folderFilter === "uploads" && !item.isUpload) return false;
      if (folderFilter !== "all" && folderFilter !== "uploads" && item.folder !== folderFilter) {
        return false;
      }
      if (!keyword) return true;
      return (
        item.name.toLowerCase().includes(keyword) ||
        item.url.toLowerCase().includes(keyword) ||
        item.folder.toLowerCase().includes(keyword)
      );
    });
  }, [items, folderFilter, searchText]);

  const folderOptions = useMemo(() => {
    const options = [
      { label: `Tất cả ảnh (${items.length})`, value: "all" },
      {
        label: `Ảnh đã tải lên (${items.filter((item) => item.isUpload).length})`,
        value: "uploads",
      },
    ];
    folders
      .filter((folder) => folder !== "uploads")
      .forEach((folder) => {
        options.push({ label: `Thư mục: ${folder}`, value: folder });
      });
    return options;
  }, [folders, items]);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={920}
      title={
        <Space>
          <FolderOpenOutlined />
          <span>{title}</span>
          <Tag color="purple">{filteredItems.length} ảnh</Tag>
        </Space>
      }
      destroyOnClose
      className="media-browser-modal"
    >
      <div className="media-browser__toolbar">
        <Input.Search
          allowClear
          placeholder="Tìm theo tên tệp hoặc đường dẫn..."
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          style={{ width: 260, maxWidth: "100%" }}
        />
        <Select
          value={folderFilter}
          onChange={setFolderFilter}
          options={folderOptions}
          style={{ width: 220, maxWidth: "100%" }}
        />
        <Space wrap>
          <Upload
            accept={ALLOWED_IMAGE_TYPES.join(",")}
            showUploadList={false}
            multiple
            customRequest={handleUpload}
            disabled={uploading}
          >
            <Button type="primary" icon={<UploadOutlined />} loading={uploading}>
              Tải ảnh lên
            </Button>
          </Upload>
          <Button icon={<ReloadOutlined />} onClick={loadMedia} loading={loading}>
            Làm mới
          </Button>
        </Space>
      </div>

      {loading ? (
        <div className="media-browser__loading">
          <Spin tip="Đang tải thư viện ảnh..." />
        </div>
      ) : filteredItems.length === 0 ? (
        <Empty
          description="Chưa có ảnh nào phù hợp"
          style={{ padding: "40px 0" }}
        />
      ) : (
        <div className="media-browser__grid">
          {filteredItems.map((item) => {
            const isSelected = selectedUrl === item.url;
            return (
              <div
                key={item.url}
                className={`media-browser__card${isSelected ? " is-selected" : ""}`}
              >
                <div
                  className="media-browser__thumb"
                  onClick={() => onSelect?.(item.url, item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect?.(item.url, item);
                    }
                  }}
                >
                  <img src={item.url} alt={item.name} loading="lazy" />
                  {item.isUpload && (
                    <span className="media-browser__badge">Mới tải lên</span>
                  )}
                </div>

                <div className="media-browser__meta">
                  <Text ellipsis={{ tooltip: item.name }} strong style={{ fontSize: 12 }}>
                    {item.name}
                  </Text>
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    {item.folder} · {formatFileSize(item.size)}
                  </Text>
                </div>

                <div className="media-browser__actions">
                  <Button
                    type="primary"
                    size="small"
                    icon={<CheckOutlined />}
                    onClick={() => onSelect?.(item.url, item)}
                  >
                    Chọn
                  </Button>
                  <Space size={4}>
                    <Button
                      size="small"
                      icon={<EyeOutlined />}
                      title="Xem ảnh"
                      onClick={() => setPreviewUrl(item.url)}
                    />
                    <Popconfirm
                      title="Xóa ảnh khỏi máy chủ?"
                      description="Ảnh đã dùng trong bài viết cũ có thể bị lỗi hiển thị nếu bị xóa."
                      okText="Xóa"
                      cancelText="Hủy"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => handleDelete(item)}
                    >
                      <Button
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        loading={deletingUrl === item.url}
                        title="Xóa ảnh"
                      />
                    </Popconfirm>
                  </Space>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewUrl && (
        <Image
          width={0}
          height={0}
          style={{ display: "none" }}
          src={previewUrl}
          preview={{
            visible: Boolean(previewUrl),
            src: previewUrl,
            onVisibleChange: (visible) => {
              if (!visible) setPreviewUrl("");
            },
          }}
        />
      )}
    </Modal>
  );
}
