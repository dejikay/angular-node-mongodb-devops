import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Task, TaskService } from './task.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit {
  private readonly taskService = inject(TaskService);

  tasks: Task[] = [];
  newTitle = '';
  loading = false;
  error = '';
  saving = false;

  ngOnInit(): void {
    this.loadTasks();
  }

  get completedCount(): number {
    return this.tasks.filter((task) => task.completed).length;
  }

  loadTasks(): void {
    this.loading = true;
    this.error = '';
    this.taskService.list().subscribe({
      next: (tasks) => {
        this.tasks = tasks;
        this.loading = false;
      },
      error: (err: HttpErrorResponse) => {
        this.error = err.error?.message ?? 'Could not load tasks. Check the API and database.';
        this.loading = false;
      }
    });
  }

  addTask(): void {
    const title = this.newTitle.trim();
    if (!title || this.saving) return;

    this.saving = true;
    this.error = '';
    this.taskService.create(title).subscribe({
      next: (task) => {
        this.tasks = [task, ...this.tasks];
        this.newTitle = '';
        this.saving = false;
      },
      error: (err: HttpErrorResponse) => {
        this.error = err.error?.message ?? 'Could not create task.';
        this.saving = false;
      }
    });
  }

  toggleTask(task: Task): void {
    this.taskService.update(task._id, { completed: !task.completed }).subscribe({
      next: (updated) => {
        this.tasks = this.tasks.map((item) => item._id === updated._id ? updated : item);
      },
      error: () => this.error = 'Could not update task.'
    });
  }

  deleteTask(task: Task): void {
    this.taskService.remove(task._id).subscribe({
      next: () => this.tasks = this.tasks.filter((item) => item._id !== task._id),
      error: () => this.error = 'Could not delete task.'
    });
  }
}
