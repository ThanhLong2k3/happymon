import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Empty,
  Image,
  Input,
  Modal,
  Popconfirm,
  Space,
  Spin,
  Tag,
  Tree,
  Typography,
  Upload,
  message,
} from "antd";
import {
  CheckOutlined,
  DeleteOutlined,
  EyeOutlined,
  EditOutlined,
  FolderAddOutlined,
  FolderOpenOutlined,
  ReloadOutlined,
  UploadOutlined,
} from "@ant-design/icons";

const { Text } = Typography;
const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildFolderTree(folders) {
  const root = { children: new Map() };

  for (const folder of folders) {
    if (!folder || folder === "uploads") continue;
    const parts = folder.split("/").filter(Boolean);
    let node = root;
    let currentPath = "";
    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      if (!node.children.has(part)) {
        node.children.set(part, {
          name: part,
          path: currentPath,
          children: new Map(),
        });
      }
      node = node.children.get(part);
    }
  }

  function toTreeNodes(node) {
    const children = Array.from(node.children.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((child) => ({
        title: child.name,
        key: child.path,
        children: toTreeNodes(child),
      }));
    return children.length > 0 ? children : undefined;
  }

  return toTreeNodes(root) || [];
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
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState([]);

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
      const nextFolders = Array.isArray(result.folders) ? result.folders : [];
      setFolders(nextFolders);
      setExpandedKeys((prev) => {
        if (prev.length > 0) return prev;
        return nextFolders.filter((folder) => !folder.includes("/"));
      });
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

  async function handleCreateFolder() {
    const parentHint =
      folderFilter !== "all" && folderFilter !== "uploads"
        ? ` — sẽ tạo bên trong "${folderFilter}"`
        : "";
    const name = window.prompt(
      `Tên thư mục mới (chữ thường, số, "-" hoặc "_")${parentHint}:`,
    );
    if (name === null) return;
    const trimmed = name.trim();
    if (!trimmed) return;

    setCreatingFolder(true);
    try {
      const response = await apiFetch("/api/admin/media/folders", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: trimmed,
          parent:
            folderFilter !== "all" && folderFilter !== "uploads"
              ? folderFilter
              : "root",
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Tạo thư mục thất bại.");
      }
      message.success(result.message || "Đã tạo thư mục.");
      await loadMedia();
      if (result.folder) {
        setExpandedKeys((prev) =>
          prev.includes(result.folder) ? prev : [...prev, result.folder],
        );
        setFolderFilter(result.folder);
      }
    } catch (error) {
      if (!error.sessionExpired) {
        message.error(error.message || "Tạo thư mục thất bại.");
      }
    } finally {
      setCreatingFolder(false);
    }
  }

  async function handleRenameFolder(folder) {
    const newName = window.prompt(
      `Tên mới cho thư mục "${folder}" (chữ thường, số, "-" hoặc "_"):`,
    );
    if (newName === null) return;
    const trimmed = newName.trim();
    if (!trimmed || trimmed === folder.split("/").pop()) return;

    try {
      const response = await apiFetch("/api/admin/media/folders", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ folder, name: trimmed }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Đổi tên thư mục thất bại.");
      }
      message.success(result.message || "Đã đổi tên thư mục.");
      if (result.warning) message.warning(result.warning, 6);
      if (folderFilter === folder && result.folder) {
        setFolderFilter(result.folder);
      }
      setExpandedKeys((prev) =>
        prev.map((key) => (key === folder ? result.folder : key)),
      );
      await loadMedia();
    } catch (error) {
      if (!error.sessionExpired) {
        message.error(error.message || "Đổi tên thư mục thất bại.");
      }
    }
  }

  async function handleDeleteFolder(folder, { force = false } = {}) {
    try {
      const response = await apiFetch("/api/admin/media/folders", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ folder, force }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        // Thư mục còn ảnh: hỏi người dùng có muốn xóa cả thư mục cùng ảnh không
        if (result.canForce && result.imageCount > 0) {
          Modal.confirm({
            title: `Xóa thư mục "${folder}" cùng ${result.imageCount} ảnh bên trong?`,
            content:
              "Các ảnh này có thể đang được dùng trong bài viết. Sau khi xóa, ảnh trong bài viết cũ sẽ không hiển thị nữa.",
            okText: `Xóa thư mục và ${result.imageCount} ảnh`,
            okButtonProps: { danger: true },
            cancelText: "Hủy",
            onOk: () => handleDeleteFolder(folder, { force: true }),
          });
          return;
        }
        throw new Error(result.error || "Xóa thư mục thất bại.");
      }
      message.success(
        result.deletedImages > 0
          ? `Đã xóa thư mục ${folder} và ${result.deletedImages} ảnh.`
          : `Đã xóa thư mục ${folder}.`,
      );
      if (folderFilter === folder || folderFilter.startsWith(`${folder}/`)) {
        setFolderFilter("all");
      }
      setExpandedKeys((prev) =>
        prev.filter((key) => key !== folder && !key.startsWith(`${folder}/`)),
      );
      await loadMedia();
    } catch (error) {
      if (!error.sessionExpired) {
        message.error(error.message || "Xóa thư mục thất bại.");
      }
    }
  }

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
      const query =
        folderFilter !== "all" && folderFilter !== "uploads"
          ? `?folder=${encodeURIComponent(folderFilter)}`
          : "";
      const response = await apiFetch(`/api/admin/upload${query}`, {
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
      message.success(
        folderFilter !== "all" && folderFilter !== "uploads"
          ? `Đã tải ảnh lên thư mục "${folderFilter}".`
          : "Đã tải ảnh mới lên thư viện.",
      );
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
      if (
        folderFilter !== "all" &&
        folderFilter !== "uploads" &&
        item.folder !== folderFilter
      ) {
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

  const folderTreeData = useMemo(() => buildFolderTree(folders), [folders]);

  // Đếm ảnh kể cả trong thư mục con (khớp với logic đếm phía server)
  const hasImagesInFolder = items.some(
    (item) =>
      item.folder === folderFilter ||
      item.folder.startsWith(`${folderFilter}/`),
  );
  const canManageFolder = folderFilter !== "all" && folderFilter !== "uploads";

  // Chọn node trên cây: đổi bộ lọc + tự mở rộng các thư mục cha để node hiển thị
  function handleTreeSelect(selectedKeys) {
    const key = selectedKeys[0];
    if (!key) return;
    setFolderFilter(key);
    const parts = key.split("/");
    const ancestorKeys = parts
      .slice(0, -1)
      .map((_, index) => parts.slice(0, index + 1).join("/"));
    setExpandedKeys((prev) =>
      Array.from(new Set([...prev, ...ancestorKeys, key])),
    );
  }

  const treeTitleRender = (node) => {
    const isActive = folderFilter === node.key;
    const imageCount = items.filter(
      (item) =>
        item.folder === node.key || item.folder.startsWith(`${node.key}/`),
    ).length;
    return (
      <span
        className={`media-browser__tree-label${isActive ? " is-active" : ""}`}
      >
        <span className="media-browser__tree-name">{node.title}</span>
        {imageCount > 0 && (
          <span className="media-browser__tree-count">{imageCount}</span>
        )}
      </span>
    );
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={1040}
      title={
        <Space>
          <FolderOpenOutlined />
          <span>{title}</span>
          <Tag color="purple">{filteredItems.length} ảnh</Tag>
          {canManageFolder && <Tag color="blue">{folderFilter}</Tag>}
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
        <Space wrap>
          <Button
            icon={<FolderAddOutlined />}
            loading={creatingFolder}
            title={
              canManageFolder
                ? `Tạo thư mục con bên trong "${folderFilter}"`
                : "Tạo thư mục mới ở thư mục gốc"
            }
            onClick={handleCreateFolder}
          >
            Tạo thư mục
          </Button>
          <Upload
            accept={ALLOWED_IMAGE_TYPES.join(",")}
            showUploadList={false}
            multiple
            customRequest={handleUpload}
            disabled={uploading}
          >
            <Button
              type="primary"
              icon={<UploadOutlined />}
              loading={uploading}
              title={
                canManageFolder
                  ? `Ảnh sẽ được lưu vào thư mục "${folderFilter}"`
                  : "Ảnh sẽ được lưu vào thư mục mặc định (uploads)"
              }
            >
              Tải ảnh lên
            </Button>
          </Upload>
          {canManageFolder && (
            <Button
              icon={<EditOutlined />}
              title={`Đổi tên thư mục "${folderFilter}"`}
              onClick={() => handleRenameFolder(folderFilter)}
            />
          )}
          {canManageFolder && (
            <Popconfirm
              title={
                hasImagesInFolder
                  ? `Thư mục ${folderFilter} còn ảnh. Vẫn xóa?`
                  : `Xóa thư mục ${folderFilter}?`
              }
              description={
                hasImagesInFolder
                  ? "Sẽ hỏi xác nhận xóa cả ảnh bên trong (kể cả thư mục con) trước khi xóa."
                  : "Thư mục đang trống, sẽ xóa ngay."
              }
              okText="Tiếp tục"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDeleteFolder(folderFilter)}
            >
              <Button
                danger
                icon={<DeleteOutlined />}
                title="Xóa thư mục hiện tại"
              />
            </Popconfirm>
          )}
          <Button
            icon={<ReloadOutlined />}
            onClick={loadMedia}
            loading={loading}
          >
            Làm mới
          </Button>
        </Space>
      </div>

      {loading ? (
        <div className="media-browser__loading">
          <Spin tip="Đang tải thư viện ảnh..." />
        </div>
      ) : (
        <div className="media-browser__layout">
          <div className="media-browser__sidebar">
            <div
              className={`media-browser__tree-label${folderFilter === "all" ? " is-active" : ""}`}
              onClick={() => setFolderFilter("all")}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setFolderFilter("all");
                }
              }}
            >
              <span className="media-browser__tree-name">Tất cả ảnh</span>
              <span className="media-browser__tree-count">{items.length}</span>
            </div>
            <div
              className={`media-browser__tree-label${folderFilter === "uploads" ? " is-active" : ""}`}
              onClick={() => setFolderFilter("uploads")}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setFolderFilter("uploads");
                }
              }}
            >
              <span className="media-browser__tree-name">uploads</span>
              <span className="media-browser__tree-count">
                {items.filter((item) => item.isUpload).length}
              </span>
            </div>
            {folderTreeData.length > 0 ? (
              <Tree
                treeData={folderTreeData}
                blockNode
                selectedKeys={[folderFilter]}
                expandedKeys={expandedKeys}
                onExpand={(keys) => setExpandedKeys(keys)}
                titleRender={treeTitleRender}
                selectable
                onSelect={handleTreeSelect}
              />
            ) : (
              <Text
                type="secondary"
                style={{ fontSize: 12, padding: "8px 4px", display: "block" }}
              >
                Chưa có thư mục nào.
              </Text>
            )}
          </div>

          <div className="media-browser__content">
            {filteredItems.length === 0 ? (
              <Empty
                description={
                  canManageFolder
                    ? `Chưa có ảnh nào trong "${folderFilter}"`
                    : "Chưa có ảnh nào phù hợp"
                }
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
                          <span className="media-browser__badge">
                            Mới tải lên
                          </span>
                        )}
                      </div>

                      <div className="media-browser__meta">
                        <Text
                          ellipsis={{ tooltip: item.name }}
                          strong
                          style={{ fontSize: 12 }}
                        >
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
          </div>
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
