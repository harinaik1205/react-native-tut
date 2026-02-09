import { createContext, useState } from "react";

export interface TodosType {
  id: number;
  text: string;
  isCompleted: boolean;
}

const initialTodos: TodosType[] = [
  {
    id: 1,
    text: "Learn React Native",
    isCompleted: false,
  },
  {
    id: 2,
    text: "Learn Design System",
    isCompleted: false,
  },
  {
    id: 3,
    text: "Learn Next.js",
    isCompleted: true,
  },
];

interface TodoContextType {
  todos: TodosType[];
  addTodo: (text: string) => void;
  deleteTodo: (id: number) => void;
  toggleTodo: (id: number) => void;
  updateTodo: (id: number, text: string) => void;
}

export const TodoContext = createContext<TodoContextType>({
  todos: initialTodos,
  addTodo: (text: string) => {},
  deleteTodo: (id: number) => {},
  toggleTodo: (id: number) => {},
  updateTodo: (id: number, text: string) => {},
});

export const TodoContextProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [todos, setTodos] = useState(initialTodos);

  const addTodo = (text: string) => {
    const newTodo = {
      id: todos.length + 1,
      text,
      isCompleted: false,
    };

    setTodos((prev) => [newTodo, ...prev]);
  };

  const deleteTodo = (id: number) => {
    const newTodos = todos.filter((todo) => todo.id !== id);
    setTodos(newTodos);
  };

  const toggleTodo = (id: number) => {
    const newTodos = todos.map((todo) => {
      if (todo.id === id) {
        return {
          ...todo,
          isCompleted: !todo.isCompleted,
        };
      }
      return todo;
    });

    setTodos(newTodos);
  };

  const updateTodo = (id: number, text: string) => {
    const newTodos = todos.map((todo) => {
      if (todo.id === id) {
        return {
          ...todo,
          text,
        };
      }

      return todo;
    });

    setTodos(newTodos);
  };

  return (
    <TodoContext.Provider
      value={{ todos, addTodo, deleteTodo, toggleTodo, updateTodo }}
    >
      {children}
    </TodoContext.Provider>
  );
};
