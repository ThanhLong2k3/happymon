import { Link } from "react-router-dom";
import { Button, Card, Col, Result, Row } from "antd";
import EnrollmentForm from "./EnrollmentForm.jsx";
import EnrollmentHero from "./EnrollmentHero.jsx";
import EnrollmentPaymentModal from "./EnrollmentPaymentModal.jsx";
import useEnrollmentRegistration from "./useEnrollmentRegistration.js";

export default function EnrollmentRegistration() {
  const {
    form,
    loading,
    paymentLoading,
    paymentChoice,
    setPaymentChoice,
    paymentFileList,
    setPaymentFileList,
    registration,
    completedSummary,
    minEnrollmentDate,
    submitRegistration,
    confirmPayment,
    resetCompleted,
    validatePaymentImage,
  } = useEnrollmentRegistration();

  return (
    <section className="site-section enrollment-section" id="registration">
      <div className="site-container">
        <div className="enrollment-heading page-heading">
          <span className="eyebrow-tag">Bắt đầu hành trình cùng Happy</span>
          <h1 className="section-title">Đăng ký nhập học</h1>
          <p className="section-desc">
            Ba mẹ điền thông tin đăng ký nhập học cho bé. Bộ phận tuyển sinh sẽ
            liên hệ hướng dẫn hoàn thiện hồ sơ.
          </p>
        </div>

        <Row gutter={[28, 28]} align="stretch">
          <Col xs={24} lg={14}>
            {completedSummary ? (
              <Card className="enrollment-form-card">
                <Result
                  status="success"
                  title="Đăng ký nhập học thành công!"
                  subTitle={
                    <>
                      <div>
                        Mã hồ sơ: <strong>#{completedSummary.id}</strong> — Bé{" "}
                        <strong>{completedSummary.childName}</strong>
                      </div>
                      <div style={{ marginTop: 6 }}>
                        {completedSummary.paymentStatus === "proof_submitted"
                          ? "Nhà trường đã nhận được ảnh biên nhận giữ chỗ và sẽ liên hệ xác nhận qua số điện thoại "
                          : "Hồ sơ đã được ghi nhận (nộp phí giữ chỗ sau). Nhà trường sẽ liên hệ hướng dẫn qua số điện thoại "}
                        <strong>{completedSummary.parentPhone}</strong>.
                      </div>
                    </>
                  }
                  extra={[
                    <Button
                      key="again"
                      type="primary"
                      shape="round"
                      onClick={resetCompleted}
                    >
                      Đăng ký thêm bé khác
                    </Button>,
                    <Link key="home" to="/">
                      <Button shape="round">Về trang chủ</Button>
                    </Link>,
                  ]}
                />
              </Card>
            ) : (
              <EnrollmentForm
                form={form}
                loading={loading}
                minEnrollmentDate={minEnrollmentDate}
                onSubmit={submitRegistration}
              />
            )}
          </Col>

          <Col xs={24} lg={10}>
            <EnrollmentHero />
          </Col>
        </Row>
      </div>

      <EnrollmentPaymentModal
        registration={registration}
        paymentChoice={paymentChoice}
        setPaymentChoice={setPaymentChoice}
        paymentFileList={paymentFileList}
        setPaymentFileList={setPaymentFileList}
        paymentLoading={paymentLoading}
        onConfirm={confirmPayment}
        validatePaymentImage={validatePaymentImage}
      />
    </section>
  );
}
