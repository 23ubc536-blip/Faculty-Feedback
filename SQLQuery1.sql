SELECT * FROM dbo.Department;
SELECT * FROM dbo.Program;
SELECT * FROM dbo.Semester;
SELECT * FROM dbo.Section;
SELECT * FROM dbo.Subject;
SELECT * FROM dbo.Feedback_Question
ORDER BY display_order;
SELECT * FROM dbo.Feedback_Comment;
SELECT * FROM dbo.Feedback_Answer;
SELECT
    fs.submission_id,
    stu.reg_no,
    stu.student_name,
    staff.staff_name,
    sub.subject_name,
    fq.display_order,
    fq.question_text,
    fa.rating,
    fc.comment_text,
    fs.submitted_at
FROM dbo.Feedback_Submission fs
JOIN dbo.Student stu ON stu.student_id = fs.student_id
JOIN dbo.Teaching_Assignment ta ON ta.assign_id = fs.assign_id
JOIN dbo.Staff staff ON staff.staff_id = ta.staff_id
JOIN dbo.Subject sub ON sub.subject_id = ta.subject_id
JOIN dbo.Feedback_Answer fa ON fa.submission_id = fs.submission_id
JOIN dbo.Feedback_Question fq ON fq.question_id = fa.question_id
LEFT JOIN dbo.Feedback_Comment fc ON fc.submission_id = fs.submission_id
ORDER BY fs.submission_id, fq.display_order;
SELECT
    staff.staff_name,
    sub.subject_name,
    ROUND(AVG(CAST(fa.rating AS FLOAT)), 2) AS avg_rating
FROM dbo.Feedback_Answer fa
JOIN dbo.Feedback_Submission fs ON fs.submission_id = fa.submission_id
JOIN dbo.Teaching_Assignment ta ON ta.assign_id = fs.assign_id
JOIN dbo.Staff staff ON staff.staff_id = ta.staff_id
JOIN dbo.Subject sub ON sub.subject_id = ta.subject_id
GROUP BY staff.staff_name, sub.subject_name
ORDER BY staff.staff_name;
