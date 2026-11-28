import { Col, Form, Input, InputNumber, Row } from "antd";
import ImageUploadField from "../../shared/components/ImageUploadField.jsx";
import RichTextEditor from "../../shared/components/RichTextEditor.jsx";

export default function TeacherFormFields({ modalType, token, adminFetch }) {
  if (modalType !== "teacher") return null;

  return (
    <Row gutter={[24, 12]}>
      <Col xs={24} lg={16}>
        <Form.Item
          name="name"
          label="Họ và tên"
          rules={[{ required: true, message: "Vui lòng nhập họ tên" }]}
        >
          <Input size="large" placeholder="Ví dụ: Cô Nguyễn Thị Huyền" />
        </Form.Item>
        <Form.Item name="bio" label="Tiểu sử / Quá trình công tác">
          <RichTextEditor token={token} apiFetch={adminFetch} />
        </Form.Item>
      </Col>

      <Col xs={24} lg={8}>
        <Form.Item
          name="slug"
          label="Slug (đường dẫn)"
          rules={[{ required: true, message: "Vui lòng nhập slug" }]}
        >
          <Input placeholder="co-nguyen-thi-huyen" />
        </Form.Item>
        <Form.Item name="roleTitle" label="Chức danh">
          <Input placeholder="Giáo viên Montessori" />
        </Form.Item>
        <Row gutter={12}>
          <Col span={14}>
            <Form.Item name="className" label="Lớp phụ trách">
              <Input placeholder="Newton 3, Teresa..." />
            </Form.Item>
          </Col>
          <Col span={10}>
            <Form.Item name="displayOrder" label="Thứ tự">
              <InputNumber min={0} style={{ width: "100%" }} />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="avatarUrl" label="Ảnh đại diện">
          <ImageUploadField token={token} apiFetch={adminFetch} />
        </Form.Item>
      </Col>
    </Row>
  );
}
