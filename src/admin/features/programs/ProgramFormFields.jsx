import { Col, Form, Input, InputNumber, Row, Select } from "antd";
import ImageUploadField from "../../shared/components/ImageUploadField.jsx";
import RichTextEditor from "../../shared/components/RichTextEditor.jsx";

const { TextArea } = Input;

export default function ProgramFormFields({ modalType, token, adminFetch }) {
  if (modalType !== "program") return null;

  return (
    <Row gutter={[24, 12]}>
      <Col xs={24} lg={16}>
        <Form.Item
          name="title"
          label="Tên chương trình / CLB"
          rules={[{ required: true, message: "Vui lòng nhập tên chương trình" }]}
        >
          <Input size="large" placeholder="Ví dụ: Câu lạc bộ Âm nhạc" />
        </Form.Item>
        <Form.Item name="description" label="Mô tả chi tiết">
          <RichTextEditor token={token} apiFetch={adminFetch} />
        </Form.Item>
      </Col>

      <Col xs={24} lg={8}>
        <Form.Item
          name="slug"
          label="Slug URL"
          rules={[{ required: true, message: "Vui lòng nhập slug" }]}
        >
          <Input placeholder="cau-lac-bo-am-nhac" />
        </Form.Item>
        <Row gutter={12}>
          <Col span={14}>
            <Form.Item name="category" label="Phân loại">
              <Select
                options={[
                  { value: "montessori", label: "Montessori" },
                  { value: "club", label: "Câu lạc bộ" },
                  { value: "english", label: "Tiếng Anh" },
                  { value: "skill", label: "Kỹ năng" },
                  { value: "nutrition", label: "Dinh dưỡng" },
                ]}
              />
            </Form.Item>
          </Col>
          <Col span={10}>
            <Form.Item name="displayOrder" label="Thứ tự">
              <InputNumber min={0} style={{ width: "100%" }} />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="ageGroup" label="Độ tuổi">
          <Input placeholder="18 tháng - 6 tuổi" />
        </Form.Item>
        <Form.Item name="featuredImage" label="Hình ảnh chương trình">
          <ImageUploadField token={token} apiFetch={adminFetch} />
        </Form.Item>
        <Form.Item name="shortDescription" label="Mô tả ngắn">
          <TextArea rows={4} placeholder="Tóm tắt ngắn gọn về chương trình..." />
        </Form.Item>
      </Col>
    </Row>
  );
}
