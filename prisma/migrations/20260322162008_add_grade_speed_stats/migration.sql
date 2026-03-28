-- CreateTable
CREATE TABLE "GradeSpeedStats" (
    "id" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "gradePercent" INTEGER NOT NULL,
    "avgSpeed" DOUBLE PRECISION NOT NULL,
    "minSpeed" DOUBLE PRECISION NOT NULL,
    "maxSpeed" DOUBLE PRECISION NOT NULL,
    "pointCount" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GradeSpeedStats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GradeSpeedStats_activityId_idx" ON "GradeSpeedStats"("activityId");

-- CreateIndex
CREATE INDEX "GradeSpeedStats_gradePercent_idx" ON "GradeSpeedStats"("gradePercent");

-- CreateIndex
CREATE INDEX "GradeSpeedStats_date_idx" ON "GradeSpeedStats"("date");

-- CreateIndex
CREATE UNIQUE INDEX "GradeSpeedStats_activityId_gradePercent_key" ON "GradeSpeedStats"("activityId", "gradePercent");

-- AddForeignKey
ALTER TABLE "GradeSpeedStats" ADD CONSTRAINT "GradeSpeedStats_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
