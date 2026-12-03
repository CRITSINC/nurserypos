import { Control, FieldValues, Path } from "react-hook-form";

import {
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormControl,
} from "@/components/admin/ui/form";
import { Input } from "@/components/admin/ui/input";
import { cn } from "@/lib/utils";

type FormPriceInputProps<TFormData extends FieldValues> = {
  control: Control<TFormData>;
  name: Path<TFormData>;
  label: string;
  placeholder: string;
  labelClassName?: string;
  containerClassName?: string;
  prefixClassName?: string;
  inputClassName?: string;
};

function FormPriceInput<TFormData extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  labelClassName,
  containerClassName,
  prefixClassName,
  inputClassName,
}: FormPriceInputProps<TFormData>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex flex-col md:flex-row md:gap-x-4 md:space-y-0">
          <FormLabel className={cn("md:flex-shrink-0 md:w-1/4 md:mt-2.5 leading-snug text-[#374151] font-medium", labelClassName)}>
            {label}
          </FormLabel>

          <div className="space-y-2 w-full">
            <FormControl>
            <div
              className={cn(
                "flex h-10 overflow-hidden rounded-md !border !border-[#9CA3AF] bg-transparent focus-within:!border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/20",
                containerClassName
              )}
            >
              <div
                className={cn(
                  "flex w-10 items-center justify-center !border-r !border-[#9CA3AF] bg-[#E5E9EE] text-[#374151] font-medium",
                  prefixClassName
                )}
              >
                $
              </div>

              <Input
                type="text"
                inputMode="decimal"
                className={cn(
                  "h-full flex-1 !border-0 rounded-none bg-transparent shadow-none px-3 text-[#111827] placeholder:text-[#6B7280] focus-visible:ring-0 focus-visible:ring-offset-0",
                  inputClassName
                )}
                {...field}
              />
            </div>
            </FormControl>

            <FormMessage />
          </div>
        </FormItem>
      )}
    />
  );
}

export default FormPriceInput;
