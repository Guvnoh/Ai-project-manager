-- CreateEnum
CREATE TYPE "DocumentCategory" AS ENUM ('CONTRACT', 'DRAWING', 'REPORT', 'CORRESPONDENCE', 'FINANCIAL', 'OTHER');

-- AlterEnum (own transaction so the new value is committed before it is used)
ALTER TYPE "DocumentStatus" ADD VALUE 'PENDING' BEFORE 'UPLOADED';
