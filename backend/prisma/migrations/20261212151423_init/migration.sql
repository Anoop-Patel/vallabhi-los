-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CUSTOMER', 'OPS', 'CREDIT', 'ADMIN');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('SUBMITTED', 'UNDER_OPS_REVIEW', 'PENDING_DOCUMENTS', 'UNDER_CREDIT_REVIEW', 'APPROVED', 'REJECTED', 'READY_FOR_DISBURSEMENT');

-- CreateEnum
CREATE TYPE "TimelineAction" AS ENUM ('SUBMIT', 'START_OPS_REVIEW', 'REQUEST_DOCUMENTS', 'RESUBMIT_DOCUMENTS', 'FORWARD_TO_CREDIT', 'APPROVE', 'REJECT', 'MARK_READY_FOR_DISBURSEMENT');

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('PAN_CARD', 'AADHAAR_CARD', 'INCOME_PROOF', 'BANK_STATEMENT', 'PHOTO', 'OTHER');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('UPLOADED', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "EmploymentType" AS ENUM ('SALARIED', 'SELF_EMPLOYED');

-- CreateEnum
CREATE TYPE "LoanPurpose" AS ENUM ('PERSONAL', 'EDUCATION', 'MEDICAL', 'HOME_RENOVATION', 'BUSINESS', 'OTHER');

-- CreateEnum
CREATE TYPE "DecisionOutcome" AS ENUM ('APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "phone" VARCHAR(10) NOT NULL,
    "role" "Role" NOT NULL,
    "password_hash" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_applications" (
    "id" UUID NOT NULL,
    "application_no" VARCHAR(20) NOT NULL,
    "customer_id" UUID NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'SUBMITTED',
    "version" INTEGER NOT NULL DEFAULT 1,
    "full_name" VARCHAR(100) NOT NULL,
    "date_of_birth" DATE NOT NULL,
    "pan" CHAR(10) NOT NULL,
    "phone" VARCHAR(10) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "address_line1" VARCHAR(200) NOT NULL,
    "address_line2" VARCHAR(200),
    "city" VARCHAR(200) NOT NULL,
    "state" VARCHAR(200) NOT NULL,
    "pincode" CHAR(6) NOT NULL,
    "employment_type" "EmploymentType" NOT NULL,
    "employer_name" VARCHAR(200),
    "monthly_income" INTEGER NOT NULL,
    "loan_amount" INTEGER NOT NULL,
    "tenure_months" INTEGER NOT NULL,
    "purpose" "LoanPurpose" NOT NULL,
    "requested_documents" "DocumentType"[],
    "documents_requested_at" TIMESTAMPTZ(3),
    "credit_score" INTEGER,
    "credit_source" VARCHAR(30),
    "credit_fetched_at" TIMESTAMPTZ(3),
    "decision_outcome" "DecisionOutcome",
    "sanctioned_amount" INTEGER,
    "interest_rate" DECIMAL(5,2),
    "decision_remarks" VARCHAR(500),
    "decided_by_id" UUID,
    "decided_at" TIMESTAMPTZ(3),
    "assigned_ops_id" UUID,
    "assigned_credit_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loan_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "doc_type" "DocumentType" NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "status" "DocumentStatus" NOT NULL DEFAULT 'UPLOADED',
    "remarks" VARCHAR(300),
    "uploaded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verified_by_id" UUID,
    "verified_at" TIMESTAMPTZ(3),

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_files" (
    "document_id" UUID NOT NULL,
    "content" BYTEA NOT NULL,

    CONSTRAINT "document_files_pkey" PRIMARY KEY ("document_id")
);

-- CreateTable
CREATE TABLE "application_status_history" (
    "id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "action" "TimelineAction" NOT NULL,
    "from_status" "ApplicationStatus",
    "to_status" "ApplicationStatus" NOT NULL,
    "actor_id" UUID NOT NULL,
    "remarks" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_is_active_idx" ON "users"("role", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "loan_applications_application_no_key" ON "loan_applications"("application_no");

-- CreateIndex
CREATE INDEX "loan_applications_customer_id_status_idx" ON "loan_applications"("customer_id", "status");

-- CreateIndex
CREATE INDEX "loan_applications_status_created_at_idx" ON "loan_applications"("status", "created_at");

-- CreateIndex
CREATE INDEX "loan_applications_created_at_idx" ON "loan_applications"("created_at");

-- CreateIndex
CREATE INDEX "loan_applications_decided_at_idx" ON "loan_applications"("decided_at");

-- CreateIndex
CREATE INDEX "loan_applications_assigned_ops_id_idx" ON "loan_applications"("assigned_ops_id");

-- CreateIndex
CREATE INDEX "loan_applications_assigned_credit_id_idx" ON "loan_applications"("assigned_credit_id");

-- CreateIndex
CREATE INDEX "documents_application_id_uploaded_at_idx" ON "documents"("application_id", "uploaded_at");

-- CreateIndex
CREATE INDEX "application_status_history_application_id_created_at_idx" ON "application_status_history"("application_id", "created_at");

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_assigned_ops_id_fkey" FOREIGN KEY ("assigned_ops_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_assigned_credit_id_fkey" FOREIGN KEY ("assigned_credit_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "loan_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_files" ADD CONSTRAINT "document_files_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_status_history" ADD CONSTRAINT "application_status_history_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "loan_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_status_history" ADD CONSTRAINT "application_status_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written additions (not expressible in schema.prisma)
-- ---------------------------------------------------------------------------

-- Application numbers: VC-<YYYY>-<6-digit sequence>, generated by the server
CREATE SEQUENCE "application_no_seq" START 1;

-- Business rule §7.2: a customer can have only one open application at a time.
-- Enforced by the database too, so two concurrent submissions can't both succeed.
CREATE UNIQUE INDEX "loan_applications_one_open_per_customer"
  ON "loan_applications" ("customer_id")
  WHERE "status" NOT IN ('REJECTED', 'READY_FOR_DISBURSEMENT');

-- Last line of defence for the contract's value ranges
ALTER TABLE "loan_applications"
  ADD CONSTRAINT "loan_amount_range" CHECK ("loan_amount" BETWEEN 10000 AND 5000000),
  ADD CONSTRAINT "tenure_range" CHECK ("tenure_months" BETWEEN 6 AND 84),
  ADD CONSTRAINT "monthly_income_min" CHECK ("monthly_income" >= 15000),
  ADD CONSTRAINT "version_positive" CHECK ("version" >= 1),
  ADD CONSTRAINT "sanctioned_within_request" CHECK ("sanctioned_amount" IS NULL OR "sanctioned_amount" <= "loan_amount"),
  ADD CONSTRAINT "interest_rate_range" CHECK ("interest_rate" IS NULL OR "interest_rate" BETWEEN 8 AND 36);

ALTER TABLE "documents"
  ADD CONSTRAINT "document_size_limit" CHECK ("size_bytes" > 0 AND "size_bytes" <= 5242880);
