"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Plus } from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/admin/ui/sheet";

import {
  Form,
  FormField,
  FormItem,
  FormControl,
  FormMessage,
} from "@/components/admin/ui/form";

import { Input } from "@/components/admin/ui/input";

import {
  FormSheetBody,
  FormSheetContent,
  FormSheetFooter,
  FormSheetHeader,
} from "@/components/admin/shared/form/FormSheet";

import { FormSubmitButton } from "@/components/admin/shared/form/FormSubmitButton";

import { Button } from "@/components/admin/ui/button";

import {
  categoryFormSchema,
  CategoryFormInput,
  CategoryFormData,
} from "./schema";

import {
  useGetCategoryQuery,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
} from "@/redux/services/category";

import { Category } from "@/types/category.types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isEdit?: boolean;
  categoryId?: number;
  initialData?: Category;
};

export default function CategoryForm({
  open,
  onOpenChange,
  isEdit = false,
  categoryId,
  initialData,
}: Props) {
  const [
    createCategory,
    { isLoading: creating },
  ] = useCreateCategoryMutation();

  const [
    updateCategory,
    { isLoading: updating },
  ] = useUpdateCategoryMutation();

  const {
    data,
    isLoading,
    isError,
  } = useGetCategoryQuery(Number(categoryId), {
    skip: !categoryId,
  });

  const category = data?.data;

  const [
    newSubcategory,
    setNewSubcategory,
  ] = useState("");

  const isSubmitting = creating || updating;

  const form = useForm<
    CategoryFormInput,
    undefined,
    CategoryFormData
  >({
    resolver: zodResolver(categoryFormSchema),

    defaultValues: {
      name: "",
    },
  });

  const categoryName = useWatch({
    control: form.control,
    name: "name",
  });

  const isCategoryNameChanged =
    isEdit &&
    categoryName?.trim() !==
      (initialData?.name ?? "").trim();

  useEffect(() => {
    if (!open) {
      return;
    }

    form.reset({
      name: initialData?.name ?? "",
    });

    setNewSubcategory("");
  }, [
    open,
    initialData,
    form,
  ]);

  const onSubmit = async (
    values: CategoryFormData
  ) => {
    try {
      const categoryName =
        values.name.trim();

      const payload: {
        name: string;
        parent_id?: number;
        full_path_name?: string;
      } = {
        name: categoryName,
      };

      if (initialData?.parent) {
        payload.parent_id =
          initialData.parent.id;

        payload.full_path_name =
          `${initialData.parent.name} / ${categoryName}`;
      }

      if (
        isEdit &&
        categoryId
      ) {
        await updateCategory({
          id: categoryId,
          body: payload,
        }).unwrap();

        toast.success(
          "Category updated successfully."
        );
      }

      else {
        await createCategory(
          payload
        ).unwrap();

        toast.success(
          "Category created successfully."
        );
      }

      form.reset();

      onOpenChange(false);
    } catch (error: any) {
      toast.error(
        error?.data?.message ??
          error?.data?.error?.message ??
          "Something went wrong."
      );
    }
  };

  const handleAddSubcategory = async () => {
    const name =
      newSubcategory.trim();

    if (!name) {
      return;
    }

    if (!categoryId) {
      toast.error(
        "Unable to determine parent category."
      );
      return;
    }

    const parentName =
      category?.name ||
      initialData?.name;

    if (!parentName) {
      toast.error(
        "Unable to determine parent category."
      );
      return;
    }

    const payload = {
      name,
      parent_id: categoryId,
      full_path_name:
        `${parentName} / ${name}`,
    };

    try {
      await createCategory(
        payload
      ).unwrap();

      toast.success(
        "Subcategory added successfully."
      );

      setNewSubcategory("");
    } catch (error: any) {
      toast.error(
        error?.data?.message ??
          error?.data?.error?.message ??
          "Unable to add subcategory."
      );
    }
  };

  const parentValue =
    initialData?.parent
      ? (
          initialData.fullPathName ||
          initialData.full_path_name ||
          "None"
        )
      : "None";

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        className="
          sm:max-w-4xl
          p-0
        "
      >
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(
              onSubmit
            )}
            className="h-full"
          >
            <FormSheetContent>

              <FormSheetHeader>
                <div>
                  <SheetTitle>
                    {isEdit
                      ? "Edit Category"
                      : "Add Category"}
                  </SheetTitle>

                  <SheetDescription>
                    {isEdit
                      ? "Update category information."
                      : "Add a new category."}
                  </SheetDescription>
                </div>
              </FormSheetHeader>

              <FormSheetBody>
                <div className="space-y-6">

                  <FormField
                    control={form.control}
                    name="name"
                    render={({
                      field,
                    }) => (
                      <FormItem>
                        <div
                          className="
                            grid
                            grid-cols-[160px_minmax(0,1fr)]
                            items-center
                            gap-x-4
                          "
                        >
                          <div className="text-sm">
                            Category Name
                          </div>

                          <FormControl>
                            <Input
                              {...field}
                              placeholder="Category Name"
                              className="h-10"
                            />
                          </FormControl>
                        </div>

                        <FormMessage
                          className="
                            ml-[176px]
                          "
                        />
                      </FormItem>
                    )}
                  />

                  {isEdit && (
                    <div
                      className="
                        grid
                        grid-cols-[160px_minmax(0,1fr)]
                        items-center
                        gap-x-4
                      "
                    >
                      <div className="text-sm font-medium text-[#374151]">
                        Parent
                      </div>

                      <div
                        className="
                          text-sm
                          text-primary
                        "
                      >
                        {parentValue}
                      </div>
                    </div>
                  )}

                  {isEdit && (
                    <div className="overflow-hidden rounded-lg border border-[#C5CBD2] bg-white shadow-sm">

                      <div
                        className="
                          border-b
                          border-[#C5CBD2]
                          bg-[#D9DDE2]
                          px-4
                          py-2.5
                        "
                      >
                        <span className="text-sm font-semibold text-[#111827]">
                          Add Subcategory
                        </span>
                      </div>

                      <div
                        className="
                          grid
                          grid-cols-[160px_minmax(0,1fr)_220px]
                          items-center
                          gap-3
                          p-4
                        "
                      >
                        <div className="text-sm font-medium text-[#374151]">
                          Name
                        </div>

                        <Input
                          value={newSubcategory}
                          onChange={(event) =>
                            setNewSubcategory(event.target.value)
                          }
                          placeholder="Subcategory name"
                          className="h-10"
                        />

                        <Button
                          type="button"
                          size="sm"
                          onClick={handleAddSubcategory}
                          disabled={!newSubcategory.trim() || creating}
                          className="h-10 w-full"
                        >
                          <Plus className="mr-1.5 h-4 w-4" />
                          {creating ? "Adding..." : "Add Subcategory"}
                        </Button>
                      </div>

                    </div>
                  )}

                  {isEdit && (
                    <div className="overflow-hidden rounded-lg border border-[#C5CBD2] bg-white shadow-sm">

                      <div className="border-b border-[#C5CBD2] bg-[#D9DDE2] px-4 py-2.5">
                        <h3 className="text-sm font-semibold text-[#111827]">
                          Subcategories
                        </h3>
                      </div>

                      <div className="border-b border-[#E2E6EA] bg-[#F8FAFC] px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#4B5563]">
                        Name
                      </div>

                      {category?.children?.length ? (
                        category.children.map((child) => (
                          <div
                            key={child.id}
                            className="border-b border-[#E2E6EA] px-6 py-2.5 text-sm last:border-b-0"
                          >
                            <span className="mr-1.5 text-primary">→</span>
                            <span className="font-medium text-primary">
                              {child.name}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="px-4 py-6 text-center text-sm text-[#6B7280]">
                          No subcategories found.
                        </div>
                      )}

                    </div>
                  )}

                </div>
              </FormSheetBody>

              <FormSheetFooter>
                <FormSubmitButton
                  isPending={isSubmitting}
                  disabled={
                    isEdit &&
                    !isCategoryNameChanged
                  }
                  className="w-full"
                >
                  {isEdit
                    ? "Update Category"
                    : "Create Category"}
                </FormSubmitButton>
              </FormSheetFooter>

            </FormSheetContent>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}