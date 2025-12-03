// assignmentManager.js

// Assingnemt Class
class Assignment {
  #grade; // private grade

  constructor(assignmentName, status = "not assigned") {
    this.assignmentName = assignmentName;
    this.status = status;
    this.#grade = null;
  }

  setGrade(grade) {
    this.#grade = grade;

    // Update status based on grade
    if (grade > 50) {
      this.status = "pass";
    } else {
      this.status = "fail";
    }
  }

  getGrade() {
    return this.#grade;
  }
}

// Observer Class
class Observer {
  notify(studentName, assignmentName, status) {
    let message = "";

    switch (status) {
      case "released":
        message = `Observer → ${studentName}, ${assignmentName} has been released.`;
        break;
      case "working":
        message = `Observer → ${studentName} is working on ${assignmentName}.`;
        break;
      case "submitted":
        message = `Observer → ${studentName} has submitted ${assignmentName}.`;
        break;
      case "pass":
        message = `Observer → ${studentName} has passed ${assignmentName}`;
        break;
      case "fail":
        message = `Observer → ${studentName} has failed ${assignmentName}`;
        break;
      case "final reminder":
        message = `Observer → ${studentName}, ${assignmentName} final reminder.`;
        break;
      default:
        message = `Observer → ${studentName}, ${assignmentName} status: ${status}.`;
        break;
    }

    console.log(message);
  }
}

// Student Class
class Student {
  constructor(fullName, email, observer) {
    this.fullName = fullName;
    this.email = email;
    this.assignmentStatuses = []; // array of Assignment objects
    this.overallGrade = null;
    this._observer = observer;

    // Track working timers so reminders can submit early
    this._workingTimers = {}; // { [assignmentName]: timeoutId }
  }

  setFullName(name) {
    this.fullName = name;
  }

  setEmail(email) {
    this.email = email;
  }

  // Helper: find an assignment by name
  _getAssignment(assignmentName) {
    return this.assignmentStatuses.find(
      (a) => a.assignmentName === assignmentName
    );
  }

  // updateAssignmentStatus(name, [grade])
  updateAssignmentStatus(assignmentName, grade) {
    let assignment = this._getAssignment(assignmentName);

    // If assignment doesn't exist, create it with "released" status
    if (!assignment) {
      assignment = new Assignment(assignmentName, "released");
      this.assignmentStatuses.push(assignment);
      if (this._observer) {
        this._observer.notify(this.fullName, assignmentName, "released");
      }
    }

    // If grade provided, setGrade and notify pass/fail
    if (typeof grade === "number") {
      assignment.setGrade(grade);
      if (this._observer) {
        const status =
          assignment.status === "pass" ? "pass" : "fail";
        this._observer.notify(this.fullName, assignmentName, status);
      }
      this._recalculateOverallGrade();
    }
  }

  // getAssignmentStatus(name) -> "Pass" / "Fail" / "Hasn't been assigned" / other status
  getAssignmentStatus(assignmentName) {
    const assignment = this._getAssignment(assignmentName);

    if (!assignment) {
      return "Hasn't been assigned";
    }

    const status = assignment.status.toLowerCase();

    if (status.includes("pass")) {
      return "Pass";
    }
    if (status.includes("fail")) {
      return "Fail";
    }

    return assignment.status;
  }

  // Average of all assignments that have numeric grades
  getGrade() {
    this._recalculateOverallGrade();
    return this.overallGrade;
  }

  _recalculateOverallGrade() {
    const graded = this.assignmentStatuses.filter(
      (a) => typeof a.getGrade() === "number"
    );

    if (graded.length === 0) {
      this.overallGrade = null;
      return;
    }

    const sum = graded.reduce((acc, a) => acc + a.getGrade(), 0);
    this.overallGrade = sum / graded.length;
  }

  // startWorking(name): set status "working", then after 500ms call submitAssignment
  startWorking(assignmentName) {
    let assignment = this._getAssignment(assignmentName);

    // Ensure assignment exists & at least released
    if (!assignment) {
      this.updateAssignmentStatus(assignmentName); // creates with released
      assignment = this._getAssignment(assignmentName);
    }

    assignment.status = "working";
    if (this._observer) {
      this._observer.notify(this.fullName, assignmentName, "working");
    }

    // Clear any existing timer
    if (this._workingTimers[assignmentName]) {
      clearTimeout(this._workingTimers[assignmentName]);
    }

    // After 500ms, auto submit (unless reminder caused earlier submission)
    const timerId = setTimeout(() => {
      this.submitAssignment(assignmentName);
    }, 500);

    this._workingTimers[assignmentName] = timerId;
  }

  // submitAssignment(): change to "submitted", then after 500ms randomly grade 0-100
  submitAssignment(assignmentName) {
    const assignment = this._getAssignment(assignmentName);

    if (!assignment) {
      // If somehow submitting without assignment existing, create + submit
      this.updateAssignmentStatus(assignmentName);
    }

    // Clear any pending auto-submit timer
    if (this._workingTimers[assignmentName]) {
      clearTimeout(this._workingTimers[assignmentName]);
      delete this._workingTimers[assignmentName];
    }

    const ensuredAssignment = this._getAssignment(assignmentName);
    ensuredAssignment.status = "submitted";

    if (this._observer) {
      this._observer.notify(this.fullName, assignmentName, "submitted");
    }

    // Simulate grading asynchronously
    setTimeout(() => {
      const grade = Math.floor(Math.random() * 101); // 0–100
      ensuredAssignment.setGrade(grade);

      if (this._observer) {
        const status =
          ensuredAssignment.status === "pass" ? "pass" : "fail";
        this._observer.notify(this.fullName, assignmentName, status);
      }

      this._recalculateOverallGrade();
    }, 500);
  }
}

// ===================== ClassList =====================
class ClassList {
  constructor(observer) {
    this.students = [];
    this.observer = observer;
  }

  addStudent(student) {
    this.students.push(student);
    console.log(`${student.fullName} has been added to the classlist.`);
  }

  removeStudent(studentOrName) {
    const name =
      typeof studentOrName === "string"
        ? studentOrName
        : studentOrName.fullName;

    this.students = this.students.filter((s) => s.fullName !== name);
  }

  findStudentByName(name) {
    return this.students.find((s) => s.fullName === name) || null;
  }

  // Find students who haven't submitted / completed a particular assignment.
  // If assignmentName is omitted/undefined, find students who have any assignment
  // with "released"/"working"/"final reminder" (i.e., not submitted/graded).
  findOutstandingAssignments(assignmentName) {
    const outstandingStudents = [];

    for (const student of this.students) {
      if (assignmentName) {
        const assignment = student._getAssignment(assignmentName);

        if (!assignment) {
          // No assignment object: hasn't submitted
          outstandingStudents.push(student.fullName);
        } else {
          const status = assignment.status.toLowerCase();
          const completed =
            status === "submitted" ||
            status === "pass" ||
            status === "fail";
          if (!completed) {
            outstandingStudents.push(student.fullName);
          }
        }
      } else {
        // No specific assignment name: any outstanding assignments?
        const hasOutstanding = student.assignmentStatuses.some((a) => {
          const status = a.status.toLowerCase();
          return (
            status === "released" ||
            status === "working" ||
            status === "final reminder"
          );
        });

        if (hasOutstanding) {
          outstandingStudents.push(student.fullName);
        }
      }
    }

    return outstandingStudents;
  }

  // Release multiple assignments in parallel to all students
  // Returns a Promise that resolves when all releases are done
  releaseAssignmentsParallel(assignmentNames) {
    const allPromises = [];

    for (const assignmentName of assignmentNames) {
      for (const student of this.students) {
        const p = new Promise((resolve) => {
          // async "release" – small timeout to simulate async work
          setTimeout(() => {
            student.updateAssignmentStatus(assignmentName);
            resolve();
          }, 0);
        });
        allPromises.push(p);
      }
    }

    return Promise.all(allPromises);
  }

  // sendReminder(assignmentName):
  // - notify all students who have not completed
  // - set status to "final reminder" and notify via Observer
  // - then force submission (even if still working / not started)
  sendReminder(assignmentName) {
    for (const student of this.students) {
      let assignment = student._getAssignment(assignmentName);

      // If the assignment doesn't exist, create & release it first
      if (!assignment) {
        student.updateAssignmentStatus(assignmentName);
        assignment = student._getAssignment(assignmentName);
      }

      const status = assignment.status.toLowerCase();
      const completed =
        status === "submitted" ||
        status === "pass" ||
        status === "fail";

      if (!completed) {
        // Update status to "final reminder" and notify
        assignment.status = "final reminder";
        if (this.observer) {
          this.observer.notify(
            student.fullName,
            assignmentName,
            "final reminder"
          );
        }

        // Force submission
        student.submitAssignment(assignmentName);
      }
    }
  }
}

// Exports are here
module.exports = {
  Assignment,
  Student,
  Observer,
  ClassList,
};
