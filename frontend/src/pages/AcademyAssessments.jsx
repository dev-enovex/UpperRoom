
import { useEffect, useState } from 'react';
import api from '../services/api';

const emptyQuestion = {
  prompt: '',
  options: ['', '', '', ''],
  correctOption: '0',
  marks: '1',
};

const emptyForm = {
  courseId: '',
  title: '',
  description: '',
  type: 'quiz',
  instructions: '',
  totalMarks: '100',
  passMark: '50',
  durationMinutes: '0',
  dueDate: '',
};

const inputStyle = {
  width: '100%',
  padding: '12px',
  border: '1px solid #e3e0d8',
  borderRadius: '3px',
  marginTop: '7px',
  marginBottom: '16px',
  fontSize: '13px',
  boxSizing: 'border-box',
};

const buttonStyle = {
  padding: '11px 17px',
  border: 0,
  background: '#10182d',
  color: '#e3c66f',
  cursor: 'pointer',
  fontWeight: 700,
  fontSize: '12px',
};

export default function AcademyAssessments() {
  const [courses, setCourses] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [questions, setQuestions] = useState([{ ...emptyQuestion }]);
  const [grades, setGrades] = useState({});
  const [feedback, setFeedback] = useState({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  
async function loadData() {
  setLoading(true);

  try {
    const [courseResponse, submissionResponse] = await Promise.all([
      api.get('/academy/courses'),
      api.get('/academy/submissions'),
    ]);

    const loadedCourses = courseResponse.data.courses || [];

    const assessmentResponses = await Promise.all(
      loadedCourses.map(course =>
        api.get(`/academy/courses/${course._id}/assessments/all`)
      )
    );

    const allAssessments = assessmentResponses.flatMap(
      (response, index) =>
        (response.data.assessments || []).map(assessment => ({
          ...assessment,
          courseId: loadedCourses[index]._id,
          courseTitle: loadedCourses[index].title,
        }))
    );

    setCourses(loadedCourses);
    setAssessments(allAssessments);
    setSubmissions(submissionResponse.data.submissions || []);
  } catch (error) {
    setMessage(
      error.response?.data?.message ||
      'Unable to load Academy assessment information.'
    );
  } finally {
    setLoading(false);
  }
}


  useEffect(() => {
    loadData();
  }, []);

  function updateQuestion(index, field, value) {
    setQuestions(previous =>
      previous.map((question, i) =>
        i === index ? { ...question, [field]: value } : question
      )
    );
  }

  function updateOption(questionIndex, optionIndex, value) {
    setQuestions(previous =>
      previous.map((question, i) => {
        if (i !== questionIndex) return question;

        const options = [...question.options];
        options[optionIndex] = value;

        return { ...question, options };
      })
    );
  }

  function addQuestion() {
    setQuestions(previous => [...previous, { ...emptyQuestion }]);
  }

  function removeQuestion(index) {
    setQuestions(previous =>
      previous.length > 1
        ? previous.filter((_, i) => i !== index)
        : previous
    );
  }

  async function createAssessment(event) {
    event.preventDefault();
    setMessage('');

    if (!form.courseId) {
      setMessage('Please select a course.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description,
      type: form.type,
      instructions: form.instructions,
      totalMarks: Number(form.totalMarks),
      passMark: Number(form.passMark),
      durationMinutes: Number(form.durationMinutes || 0),
      dueDate: form.dueDate || null,
    };

    if (form.type === 'quiz') {
      payload.questions = questions.map(question => ({
        prompt: question.prompt.trim(),
        options: question.options.map(option => option.trim()),
        correctOption: Number(question.correctOption),
        marks: Number(question.marks),
      }));

      if (
        payload.questions.some(question =>
          !question.prompt ||
          question.options.some(option => !option) ||
          question.options.length < 2
        )
      ) {
        setMessage('Complete every quiz question and its answer options.');
        return;
      }
    }

    setSaving(true);

    try {
      const response = await api.post(
        `/academy/courses/${form.courseId}/assessments`,
        payload
      );

      const assessmentId = response.data.assessment?._id;

      setMessage(
        `Assessment created as a draft: ${response.data.assessment?.title || form.title}.`
      );

      setForm(emptyForm);
      setQuestions([{ ...emptyQuestion }]);

      if (assessmentId) {
        setMessage(
          'Assessment created as a draft. You can now publish it below.'
        );

        await loadData();

        // The new assessment is intentionally left unpublished.
      }
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        'Unable to create the assessment.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function publishAssessment(courseId, assessmentId, published) {
    setMessage('');

    try {
      await api.patch(
        `/academy/courses/${courseId}/assessments/${assessmentId}`,
        { published }
      );

      setMessage(
        published
          ? 'Assessment published successfully.'
          : 'Assessment unpublished successfully.'
      );

      await loadData();
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        'Unable to update assessment publication.'
      );
    }
  }

  async function gradeSubmission(submission) {
    const score = grades[submission._id];

    if (score === undefined || score === '') {
      setMessage('Enter a score before submitting the grade.');
      return;
    }

    setMessage('');

    try {
      await api.patch(
        `/academy/submissions/${submission._id}/grade`,
        {
          score: Number(score),
          feedback: feedback[submission._id] || '',
        }
      );

      setMessage('Assignment graded successfully.');
      await loadData();
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        'Unable to grade this assignment.'
      );
    }
  }

const publishedAssessments = assessments.filter(
  assessment => assessment.published
);

const draftAssessments = assessments.filter(
  assessment => !assessment.published
);
  const pendingAssignments = submissions.filter(
    submission =>
      submission.assessmentType === 'assignment' &&
      submission.status !== 'graded'
  );

  return (
    <div style={{ display: 'grid', gap: 25 }}>
      <section>
        <span style={eyebrow}>SOAR ACADEMY</span>
        <h1 style={heading}>Assessment management</h1>
        <p style={description}>
          Create quizzes, publish assignments and review student performance.
        </p>
      </section>

      {message && (
        <div style={{
          padding: 14,
          background: '#f7f3e8',
          color: '#806326',
          fontSize: 13,
        }}>
          {message}
          <button
            type="button"
            onClick={() => setMessage('')}
            style={{ float: 'right', border: 0, background: 'transparent', cursor: 'pointer' }}
          >
            ×
          </button>
        </div>
      )}

      <section style={panel}>
        <h2 style={subheading}>Create an assessment</h2>
        <p style={description}>
          Every assessment is saved as a draft first. Publish it when it is ready.
        </p>

        <form onSubmit={createAssessment}>
          <label style={fieldLabel}>Select course</label>
          <select
            style={inputStyle}
            value={form.courseId}
            onChange={e => setForm({ ...form, courseId: e.target.value })}
            required
          >
            <option value="">Choose an Academy course</option>
            {courses.map(course => (
              <option key={course._id} value={course._id}>
                {course.title}
              </option>
            ))}
          </select>

          <label style={fieldLabel}>Assessment title</label>
          <input
            style={inputStyle}
            value={form.title}
            onChange={e => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Introduction to Leadership Quiz"
            required
          />

          <label style={fieldLabel}>Description</label>
          <textarea
            style={inputStyle}
            rows="3"
            value={form.description}
            onChange={e => setForm({ ...form, description: e.target.value })}
            placeholder="Describe this assessment"
          />

          <label style={fieldLabel}>Assessment type</label>
          <select
            style={inputStyle}
            value={form.type}
            onChange={e => setForm({ ...form, type: e.target.value })}
          >
            <option value="quiz">Quiz — automatically marked</option>
            <option value="assignment">Assignment — manually graded</option>
          </select>

          <label style={fieldLabel}>Instructions</label>
          <textarea
            style={inputStyle}
            rows="3"
            value={form.instructions}
            onChange={e => setForm({ ...form, instructions: e.target.value })}
            placeholder="Instructions for students"
          />

          <div style={twoColumns}>
            <div>
              <label style={fieldLabel}>Total marks</label>
              <input
                style={inputStyle}
                type="number"
                min="1"
                value={form.totalMarks}
                onChange={e => setForm({ ...form, totalMarks: e.target.value })}
                required
              />
            </div>
            <div>
              <label style={fieldLabel}>Pass mark</label>
              <input
                style={inputStyle}
                type="number"
                min="0"
                value={form.passMark}
                onChange={e => setForm({ ...form, passMark: e.target.value })}
                required
              />
            </div>
          </div>

          <div style={twoColumns}>
            <div>
              <label style={fieldLabel}>Duration (minutes)</label>
              <input
                style={inputStyle}
                type="number"
                min="0"
                value={form.durationMinutes}
                onChange={e => setForm({ ...form, durationMinutes: e.target.value })}
              />
            </div>
            <div>
              <label style={fieldLabel}>Submission deadline</label>
              <input
                style={inputStyle}
                type="date"
                value={form.dueDate}
                onChange={e => setForm({ ...form, dueDate: e.target.value })}
              />
            </div>
          </div>

          {form.type === 'quiz' && (
            <div style={{ marginTop: 15 }}>
              <h3 style={subheading}>Quiz questions</h3>

              {questions.map((question, index) => (
                <div
                  key={index}
                  style={{
                    border: '1px solid #e8e4da',
                    padding: 17,
                    marginBottom: 16,
                  }}
                >
                  <div style={rowBetween}>
                    <strong style={{ color: '#17213b', fontSize: 13 }}>
                      Question {index + 1}
                    </strong>

                    <button
                      type="button"
                      onClick={() => removeQuestion(index)}
                      style={smallButton}
                    >
                      Remove
                    </button>
                  </div>

                  <label style={fieldLabel}>Question</label>
                  <textarea
                    style={inputStyle}
                    rows="2"
                    value={question.prompt}
                    onChange={e => updateQuestion(index, 'prompt', e.target.value)}
                    required
                  />

                  <label style={fieldLabel}>Answer options</label>

                  {question.options.map((option, optionIndex) => (
                    <input
                      key={optionIndex}
                      style={inputStyle}
                      value={option}
                      placeholder={`Option ${optionIndex + 1}`}
                      onChange={e =>
                        updateOption(index, optionIndex, e.target.value)
                      }
                      required
                    />
                  ))}

                  <label style={fieldLabel}>Correct answer</label>
                  <select
                    style={inputStyle}
                    value={question.correctOption}
                    onChange={e =>
                      updateQuestion(index, 'correctOption', e.target.value)
                    }
                  >
                    {question.options.map((option, optionIndex) => (
                      <option key={optionIndex} value={optionIndex}>
                        Option {optionIndex + 1}
                        {option.trim() ? ` — ${option}` : ''}
                      </option>
                    ))}
                  </select>

                  <label style={fieldLabel}>Question marks</label>
                  <input
                    style={inputStyle}
                    type="number"
                    min="1"
                    value={question.marks}
                    onChange={e => updateQuestion(index, 'marks', e.target.value)}
                    required
                  />
                </div>
              ))}

              <button
                type="button"
                style={secondaryButton}
                onClick={addQuestion}
              >
                + Add another question
              </button>
            </div>
          )}

          <div style={{ marginTop: 20 }}>
            <button
              type="submit"
              disabled={saving || courses.length === 0}
              style={{ ...buttonStyle, opacity: saving ? 0.6 : 1 }}
            >
              {saving ? 'Creating...' : 'Create assessment draft'}
            </button>
          </div>
        </form>
      </section>
	

<section style={panel}>
  <h2 style={subheading}>Draft assessments</h2>

  <p style={description}>
    These assessments are saved but are not yet visible to students.
  </p>

  {draftAssessments.length ? (
    draftAssessments.map(assessment => (
      <article key={assessment._id} style={recordStyle}>
        <div>
          <strong style={{ color: '#17213b', fontSize: 14 }}>
            {assessment.title}
          </strong>

          <p style={description}>
            {assessment.courseTitle} · {assessment.type} · {assessment.totalMarks} marks
          </p>
        </div>

        <button
          type="button"
          style={buttonStyle}
          onClick={() =>
            publishAssessment(
              assessment.courseId,
              assessment._id,
              true
            )
          }
        >
          Publish
        </button>
      </article>
    ))
  ) : (
    <p style={description}>
      {loading ? 'Loading drafts...' : 'No unpublished drafts.'}
    </p>
  )}
</section>


      <section style={panel}>
        <div style={rowBetween}>
          <div>
            <h2 style={subheading}>Published assessments</h2>
            <p style={description}>
              These assessments are available to eligible enrolled students.
            </p>
          </div>
          <button style={secondaryButton} onClick={loadData}>
            Refresh
          </button>
        </div>

        {publishedAssessments.length ? (
          publishedAssessments.map(assessment => (
            <article key={assessment._id} style={recordStyle}>
              <div>
                <strong style={{ color: '#17213b', fontSize: 14 }}>
                  {assessment.title}
                </strong>
                <p style={description}>
                  {assessment.courseTitle} · {assessment.type} · {assessment.totalMarks} marks
                </p>
              </div>

              <button
                type="button"
                style={smallButton}
                onClick={() =>
                  publishAssessment(
                    assessment.courseId,
                    assessment._id,
                    false
                  )
                }
              >
                Unpublish
              </button>
            </article>
          ))
        ) : (
          <p style={description}>
            {loading
              ? 'Loading assessments...'
              : 'No published assessments yet. Create an assessment above.'}
          </p>
        )}
      </section>

      <section style={panel}>
        <div style={rowBetween}>
          <div>
            <h2 style={subheading}>Student submissions</h2>
            <p style={description}>
              Review quiz results and grade assignment submissions.
            </p>
          </div>
          <button style={secondaryButton} onClick={loadData}>
            Refresh
          </button>
        </div>

        <p style={description}>
          {submissions.length} total submissions · {pendingAssignments.length} assignments awaiting grading
        </p>

        {submissions.length ? (
          submissions.map(submission => (
            <article key={submission._id} style={recordStyle}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ color: '#17213b', fontSize: 14 }}>
                  {submission.assessmentTitle}
                </strong>

                <p style={description}>
                  {submission.student
                    ? `${submission.student.firstName || ''} ${submission.student.lastName || ''}`
                    : 'Student'}{' '}
                  · {submission.student?.email || 'Email unavailable'}
                </p>

                <p style={description}>
                  {submission.course?.title || 'Academy course'} ·{' '}
                  {submission.assessmentType} · Attempt {submission.attemptNumber}
                </p>

                {submission.assessmentType === 'assignment' && (
                  <div style={{
                    background: '#f7f6f2',
                    padding: 13,
                    marginTop: 10,
                    overflowWrap: 'anywhere',
                  }}>
                    {submission.submissionText && (
                      <p style={{ fontSize: 12, color: '#4d5666', whiteSpace: 'pre-wrap' }}>
                        {submission.submissionText}
                      </p>
                    )}

                    {submission.submissionUrl && (
                      <a
                        href={submission.submissionUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: '#94732e', fontSize: 12 }}
                      >
                        Open submitted link
                      </a>
                    )}
                  </div>
                )}

                {submission.status === 'graded' ? (
                  <p style={{ color: '#806326', fontSize: 12 }}>
                    Graded: {submission.score}/{submission.totalMarks}
                    {' · '}
                    {submission.passed ? 'Passed' : 'Not passed'}
                    {submission.feedback ? ` · ${submission.feedback}` : ''}
                  </p>
                ) : submission.assessmentType === 'quiz' ? (
                  <p style={description}>Quiz awaiting result.</p>
                ) : (
                  <div style={{ marginTop: 12 }}>
                    <label style={fieldLabel}>Score (out of {submission.totalMarks})</label>
                    <input
                      style={inputStyle}
                      type="number"
                      min="0"
                      max={submission.totalMarks}
                      value={grades[submission._id] ?? ''}
                      onChange={e =>
                        setGrades({
                          ...grades,
                          [submission._id]: e.target.value,
                        })
                      }
                    />

                    <label style={fieldLabel}>Feedback to student</label>
                    <textarea
                      style={inputStyle}
                      rows="2"
                      value={feedback[submission._id] ?? ''}
                      onChange={e =>
                        setFeedback({
                          ...feedback,
                          [submission._id]: e.target.value,
                        })
                      }
                    />

                    <button
                      type="button"
                      style={buttonStyle}
                      onClick={() => gradeSubmission(submission)}
                    >
                      Submit grade
                    </button>
                  </div>
                )}
              </div>

              <span style={{
                fontSize: 10,
                color: submission.status === 'graded' ? '#806326' : '#858b96',
                textTransform: 'uppercase',
              }}>
                {submission.status}
              </span>
            </article>
          ))
        ) : (
          <p style={description}>
            {loading ? 'Loading submissions...' : 'No student submissions yet.'}
          </p>
        )}
      </section>
    </div>
  );
}

const eyebrow = {
  color: '#a9842d',
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: '0.16em',
};

const heading = {
  fontFamily: 'Cormorant Garamond, serif',
  fontSize: 34,
  color: '#17213b',
  margin: '8px 0',
};

const subheading = {
  fontFamily: 'Cormorant Garamond, serif',
  fontSize: 25,
  color: '#17213b',
  margin: '0 0 8px',
};

const description = {
  color: '#788092',
  fontSize: 12,
  lineHeight: 1.8,
};

const panel = {
  background: '#fff',
  border: '1px solid #e9e5dc',
  padding: 24,
  minWidth: 0,
};

const fieldLabel = {
  display: 'block',
  color: '#17213b',
  fontWeight: 700,
  fontSize: 12,
};

const twoColumns = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
  gap: 15,
};

const rowBetween = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 12,
  flexWrap: 'wrap',
};

const recordStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  gap: 15,
  padding: '18px 0',
  borderTop: '1px solid #ebe8e0',
};

const secondaryButton = {
  ...buttonStyle,
  background: '#f1eee5',
  color: '#806326',
};

const smallButton = {
  ...buttonStyle,
  padding: '8px 12px',
  background: '#f1eee5',
  color: '#806326',
};
